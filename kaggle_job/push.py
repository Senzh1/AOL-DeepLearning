import argparse
import base64
import json
import subprocess
import sys
from pathlib import Path

from ml.config import DATASET_SLUG, EXTRA_SOURCES, ROOT

BUILD_DIR = ROOT / "kaggle_job" / "build"
ULTRALYTICS_VERSION = "8.4.219"

BOOTSTRAP = '''import base64
import subprocess
import sys
from pathlib import Path

FILES = {files}
ARGS = {args}

src = Path("/kaggle/working/src")
for rel, data in FILES.items():
    target = src / rel
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_bytes(base64.b64decode(data))

subprocess.run([sys.executable, "-m", "pip", "install", "-q", "ultralytics=={version}", "onnx", "onnxslim", "onnxruntime"], check=True)
subprocess.run([sys.executable, "-m", "ml.train", *ARGS], cwd=src, check=True)
'''


def bundle() -> dict[str, str]:
    files = {}
    for path in sorted((ROOT / "ml").glob("*.py")):
        files[f"ml/{path.name}"] = base64.b64encode(path.read_bytes()).decode()
    return files


def build(args) -> Path:
    BUILD_DIR.mkdir(parents=True, exist_ok=True)
    train_args = [
        "--data-root", "/kaggle/input",
        "--out", "/kaggle/working/out",
        "--work", "/tmp/helm_dataset",
        "--model", args.model,
        "--epochs", str(args.epochs),
        "--imgsz", str(args.imgsz),
        "--batch", str(args.batch),
        "--fraction", str(args.fraction),
        "--patience", str(args.patience),
    ]
    if args.extra:
        train_args.append("--extra")
    if args.baseline_kernel:
        train_args += ["--baseline", "out/best.pt"]
    script = BOOTSTRAP.format(files=json.dumps(bundle(), indent=1), args=json.dumps(train_args), version=ULTRALYTICS_VERSION)
    (BUILD_DIR / "run.py").write_text(script)
    username = args.username or kaggle_username()
    metadata = {
        "id": f"{username}/{args.slug}",
        "title": args.slug,
        "code_file": "run.py",
        "language": "python",
        "kernel_type": "script",
        "is_private": "true",
        "enable_gpu": "true",
        "enable_tpu": "false",
        "enable_internet": "true",
        "dataset_sources": [DATASET_SLUG, *(source.slug for source in EXTRA_SOURCES if args.extra)],
        "competition_sources": [],
        "kernel_sources": [args.baseline_kernel] if args.baseline_kernel else [],
        "model_sources": [],
    }
    (BUILD_DIR / "kernel-metadata.json").write_text(json.dumps(metadata, indent=2))
    return BUILD_DIR


def kaggle_username() -> str:
    out = subprocess.run([sys.executable, "-m", "kaggle", "config", "view"], capture_output=True, text=True, check=True)
    for line in out.stdout.splitlines():
        if "username:" in line:
            return line.split("username:")[1].strip()
    raise SystemExit("Kaggle username not found, pass --username")


def main() -> None:
    p = argparse.ArgumentParser()
    p.add_argument("--slug", default="tilang-helm-yolo11s")
    p.add_argument("--username")
    p.add_argument("--model", default="yolo11s.pt")
    p.add_argument("--epochs", type=int, default=150)
    p.add_argument("--imgsz", type=int, default=1280)
    p.add_argument("--batch", type=int, default=16)
    p.add_argument("--patience", type=int, default=40)
    p.add_argument("--fraction", type=float, default=1.0)
    p.add_argument("--extra", action="store_true")
    p.add_argument("--baseline-kernel", default="")
    p.add_argument("--accelerator", default="")
    p.add_argument("--dry-run", action="store_true")
    args = p.parse_args()
    folder = build(args)
    print(f"built {folder}")
    if args.dry_run:
        return
    cmd = [sys.executable, "-m", "kaggle", "kernels", "push", "-p", str(folder)]
    if args.accelerator:
        cmd += ["--accelerator", args.accelerator]
    subprocess.run(cmd, check=True)


if __name__ == "__main__":
    main()
