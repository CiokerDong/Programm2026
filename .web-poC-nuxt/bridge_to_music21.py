import json
import sys
from pathlib import Path
from music21 import converter, meter, note, stream


def apply_poc_edits(musicxml_path: str, edits_path: str) -> stream.Score:
    score = converter.parse(musicxml_path)
    data = json.loads(Path(edits_path).read_text(encoding="utf-8"))

    if data.get("assistantStaff"):
        annotation_part = stream.Part(id="Annotation")
        annotation_part.partName = "Annotation"
        annotation_part.insert(0, meter.TimeSignature("4/4"))

        for item in data.get("annotations", []):
            digit = item.get("digit")
            if item["type"] == "digit" and digit:
                n = note.Rest(quarterLength=1.0)
                n.lyric = str(digit)
                annotation_part.append(n)
            elif item["type"] == "note":
                annotation_part.append(note.Rest(quarterLength=1.0))
        score.insert(0, annotation_part)

    return score


if __name__ == "__main__":
    if len(sys.argv) != 3:
        raise SystemExit("用法: bridge_to_music21.py <MusicXML> <编辑JSON>")
    result = apply_poc_edits(sys.argv[1], sys.argv[2])
    print([(p.id, p.partName) for p in result.parts])
