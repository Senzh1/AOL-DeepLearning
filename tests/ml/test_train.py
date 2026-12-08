import numpy as np
import pandas as pd
import pytest
from PIL import Image

torch = pytest.importorskip("torch")  # torch is only installed on Kaggle / GPU machines

from ml.prep.mapping import CLASSES  # noqa: E402
from ml.train.train import CsvImageDataset, build_model, build_transform, export_onnx  # noqa: E402


@pytest.mark.parametrize("name", ["mobilenet_v3_large", "efficientnet_b0"])
def test_build_model_outputs_one_logit_per_class(name):
    model = build_model(name, len(CLASSES), pretrained=False).eval()
    with torch.no_grad():
        out = model(torch.randn(2, 3, 224, 224))
    assert out.shape == (2, len(CLASSES))


def test_dataset_returns_normalised_tensor_and_label(tmp_path):
    Image.fromarray(np.zeros((300, 400, 3), dtype=np.uint8)).save(tmp_path / "a.jpg")
    frame = pd.DataFrame({"path": ["a.jpg"], "class": ["b3"]})

    x, y = CsvImageDataset(tmp_path, frame, build_transform(train=False))[0]

    assert tuple(x.shape) == (3, 224, 224)
    assert y == CLASSES.index("b3")


def test_export_onnx_writes_file(tmp_path):
    pytest.importorskip("onnx")
    model = build_model("mobilenet_v3_large", len(CLASSES), pretrained=False)
    export_onnx(model, tmp_path / "m.onnx")
    assert (tmp_path / "m.onnx").stat().st_size > 0
