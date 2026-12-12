import pytest

from ml.alarm import AlarmConfig, Detection, TemporalAlarm
from ml.config import FIRE, SMOKE


def fire(conf=0.9):
    return Detection(FIRE, conf, (0, 0, 10, 10))


def smoke(conf=0.9):
    return Detection(SMOKE, conf, (0, 0, 10, 10))


def feed(alarm, frames, start=0.0, step=1.0):
    statuses = []
    for i, dets in enumerate(frames):
        statuses.append(alarm.update(dets, start + i * step))
    return statuses


def test_needs_min_hits_within_window():
    alarm = TemporalAlarm(AlarmConfig(window=5, min_hits=3, cooldown_s=100))
    statuses = feed(alarm, [[fire()], [], [fire()], [], [fire()]])
    assert [s.triggered for s in statuses] == [[], [], [], [], ["fire"]]
    assert statuses[-1].hits == {"smoke": 0, "fire": 3}


def test_hits_outside_window_do_not_count():
    alarm = TemporalAlarm(AlarmConfig(window=3, min_hits=2, cooldown_s=100))
    statuses = feed(alarm, [[fire()], [], [], [fire()], [], [], [fire()]])
    assert all(s.triggered == [] for s in statuses)
    assert all(s.level == "waspada" for s in statuses if s.hits["fire"])


def test_confidence_filter():
    alarm = TemporalAlarm(AlarmConfig(conf=0.5, window=3, min_hits=2))
    statuses = feed(alarm, [[fire(0.49)], [fire(0.2)], [fire(0.1)]])
    assert all(s.level == "aman" for s in statuses)
    status = alarm.update([fire(0.5)], 3.0)
    assert status.hits["fire"] == 1


def test_multiple_boxes_in_one_frame_count_once():
    alarm = TemporalAlarm(AlarmConfig(window=3, min_hits=2))
    status = alarm.update([fire(), fire(), fire()], 0.0)
    assert status.hits["fire"] == 1
    assert status.triggered == []


def test_cooldown_blocks_and_then_retriggers():
    alarm = TemporalAlarm(AlarmConfig(window=2, min_hits=1, cooldown_s=10))
    assert alarm.update([fire()], 0.0).triggered == ["fire"]
    blocked = alarm.update([fire()], 5.0)
    assert blocked.triggered == []
    assert blocked.level == "alarm"
    assert alarm.update([fire()], 9.9).triggered == []
    assert alarm.update([fire()], 10.0).triggered == ["fire"]
    assert alarm.update([fire()], 15.0).triggered == []


def test_cooldown_is_per_class():
    alarm = TemporalAlarm(AlarmConfig(window=2, min_hits=1, cooldown_s=10))
    assert alarm.update([fire()], 0.0).triggered == ["fire"]
    assert alarm.update([fire(), smoke()], 1.0).triggered == ["smoke"]


def test_both_classes_trigger_together():
    alarm = TemporalAlarm(AlarmConfig(window=2, min_hits=2))
    alarm.update([fire(), smoke()], 0.0)
    status = alarm.update([fire(), smoke()], 1.0)
    assert status.triggered == ["smoke", "fire"]


def test_levels():
    alarm = TemporalAlarm(AlarmConfig(window=4, min_hits=2, cooldown_s=0))
    assert alarm.update([], 0.0).level == "aman"
    assert alarm.update([smoke()], 1.0).level == "waspada"
    assert alarm.update([smoke()], 2.0).level == "alarm"
    assert alarm.update([], 3.0).level == "alarm"
    assert alarm.update([], 4.0).level == "alarm"
    assert alarm.update([], 5.0).level == "waspada"
    assert alarm.update([], 6.0).level == "aman"


def test_reset_clears_history_and_cooldown():
    alarm = TemporalAlarm(AlarmConfig(window=3, min_hits=1, cooldown_s=100))
    assert alarm.update([fire()], 0.0).triggered == ["fire"]
    alarm.reset()
    assert all(len(h) == 0 for h in alarm.history.values())
    assert alarm.last_alarm == {"smoke": None, "fire": None}
    assert alarm.update([], 1.0).level == "aman"
    assert alarm.update([fire()], 2.0).triggered == ["fire"]


@pytest.mark.parametrize("window,min_hits", [(5, 0), (5, 6), (0, 0), (3, -1)])
def test_invalid_config_raises(window, min_hits):
    with pytest.raises(ValueError):
        TemporalAlarm(AlarmConfig(window=window, min_hits=min_hits))


def test_default_config():
    alarm = TemporalAlarm()
    assert alarm.config == AlarmConfig(conf=0.35, window=10, min_hits=6, cooldown_s=30.0)


@pytest.mark.parametrize(
    "box,expected",
    [((0, 0, 10, 5), 50.0), ((2.5, 1, 3.5, 3), 2.0), ((10, 10, 5, 20), 0.0), ((0, 0, 0, 0), 0.0)],
)
def test_detection_area(box, expected):
    assert Detection(FIRE, 0.5, box).area == pytest.approx(expected)
