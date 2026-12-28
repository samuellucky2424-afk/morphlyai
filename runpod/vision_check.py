"""Ask the loaded model about bundled sample images, for staging checks of image reading."""
import base64
import time
from pathlib import Path

SAMPLES = Path(__file__).resolve().parent / "vision_samples"
CHECKS = (
    ("error.png", "What is wrong with this code, and how do I fix it? Show the corrected line."),
    ("chart.png", "Read this chart. Give the approximate value for each day, then the busiest day."),
    ("receipt.jpg", "Extract all the text from this photographed receipt. Keep the numbers exact."),
    ("photo.jpg", "What objects are in this photo?"),
)


def sample_url(name):
    kind = "png" if name.endswith(".png") else "jpeg"
    return f"data:image/{kind};base64," + base64.b64encode((SAMPLES / name).read_bytes()).decode()


def run_checks(ask, extra, measure):
    results = []
    for name, question in CHECKS:
        started = time.monotonic()
        output = ask(question, [sample_url(name)])
        results.append({"image": name, "seconds": round(time.monotonic() - started, 1), **output})
    started = time.monotonic()
    several = ask("Describe each image in one short sentence, in order.", [sample_url(name) for name, _ in CHECKS[:3]])
    results.append({"image": "three together", "seconds": round(time.monotonic() - started, 1), **several})
    try:
        results.append({"image": "receipt.jpg in Research and Code", **extra([sample_url("receipt.jpg")])})
    except (OSError, ValueError, KeyError, IndexError, TypeError) as error:
        results.append({"error": f"Research or Code check failed: {type(error).__name__}"})
    return {"vision_check": results, **measure()}
