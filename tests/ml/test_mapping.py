from pathlib import PurePosixPath

import pytest

from ml.prep.mapping import CATEGORY, CLASSES, SOURCES, map_label


@pytest.mark.parametrize(
    "source, rel_path, expected",
    [
        ("trashnet", "dataset-resized/cardboard/cardboard1.jpg", ("cardboard", "kertas")),
        ("trashnet", "dataset-resized/glass/glass1.jpg", ("glass", "kaca")),
        ("trashnet", "dataset-resized/trash/trash1.jpg", ("trash", None)),
        ("realwaste", "realwaste-main/RealWaste/Food Organics/x.jpg", ("Food Organics", "organik")),
        ("realwaste", "realwaste-main/RealWaste/Vegetation/x.jpg", ("Vegetation", "organik")),
        ("realwaste", "realwaste-main/RealWaste/Textile Trash/x.jpg", ("Textile Trash", None)),
        ("gd_v2", "original/battery/battery_1.jpg", ("battery", "b3")),
        ("gd_v2", "original/biological/b.jpg", ("biological", "organik")),
        ("gd_v2", "original/shoes/s.jpg", ("shoes", None)),
        ("nextech14", "NexTech14_Waste_Dataset/train/hazardous/battery-10.jpg", ("battery", "b3")),
        ("nextech14", "NexTech14_Waste_Dataset/test/hazardous/e-waste (3).jpg", ("e-waste", "b3")),
        ("nextech14", "NexTech14_Waste_Dataset/val/recyclable/plastic12.jpg", ("plastic", "plastik")),
        ("nextech14", "NexTech14_Waste_Dataset/train/organic/garden-waste-4.jpg", ("garden-waste", "organik")),
        ("nextech14", "NexTech14_Waste_Dataset/train/recyclable/textile_fabric3.jpg", ("textile_fabric", None)),
        ("hf_4w4kt", "light_bulbs/train-00017-of-00033_5.jpg", ("light_bulbs", "b3")),
        ("hf_4w4kt", "e_waste/test-00000-of-00003_1.png", ("e_waste", "b3")),
    ],
)
def test_map_label_maps_known_classes(source, rel_path, expected):
    assert map_label(source, PurePosixPath(rel_path)) == expected


@pytest.mark.parametrize(
    "source, rel_path",
    [
        ("nextech14", "NexTech14_Waste_Dataset/train/hazardous/battery-10_aug1184.jpg"),
        ("trashnet", "__MACOSX/dataset-resized/cardboard/._cardboard1.jpg"),
        ("gd_v2", "standardized_256/battery/battery_1.jpg"),
        ("realwaste", "realwaste-main/README.md"),
    ],
)
def test_map_label_skips_augmented_metadata_and_other_variants(source, rel_path):
    assert map_label(source, PurePosixPath(rel_path)) is None


def test_every_mapped_class_has_a_category():
    assert set(CATEGORY) == set(CLASSES)
    for spec in SOURCES.values():
        assert set(spec.class_map.values()) - {None} <= set(CLASSES)


def test_unknown_source_raises():
    with pytest.raises(KeyError):
        map_label("does-not-exist", PurePosixPath("a/b.jpg"))
