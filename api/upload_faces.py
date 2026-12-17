"""
Sube a Firestore las huellas faciales guardadas en este computador.

Toma las huellas de `rostros/` y, para quien solo tenga fotos en `images/`, las calcula desde
esas fotos. Después de subirlas, esas carpetas ya no hacen falta.

Uso (desde la carpeta api):  python upload_faces.py [--force]
  --force  reemplaza también a los usuarios que ya tienen huellas en Firestore
"""
import argparse
import os
from pathlib import Path

import numpy as np

import faces
import store as face_store

PHOTOS_DIR = Path("images")
EMBEDDINGS_DIR = Path("rostros")


def local_embeddings(email: str, embeddings_dir: Path, photos_dir: Path) -> np.ndarray | None:
    """Huellas locales del usuario: las guardadas o, si no hay, las calculadas de sus fotos."""
    saved = embeddings_dir / f"{email}.npy"
    if saved.is_file():
        return np.load(saved)
    embeddings = [e for e in (faces.embedding_from_bytes(p.read_bytes())
                              for p in sorted((photos_dir / email).glob("*.jpeg")))
                  if e is not None]
    return np.array(embeddings) if len(embeddings) >= faces.MIN_FACES else None


def migrate(target, embeddings_dir: Path = EMBEDDINGS_DIR, photos_dir: Path = PHOTOS_DIR,
            force: bool = False) -> dict[str, str]:
    """Sube las huellas locales a target. Devuelve qué pasó con cada usuario."""
    emails = {p.stem for p in embeddings_dir.glob("*.npy")}
    if photos_dir.is_dir():
        emails |= {p.name for p in photos_dir.iterdir() if p.is_dir()}
    result = {}
    for email in sorted(emails):
        if not force and target.exists(email):
            result[email] = "ya estaba"
            continue
        embeddings = local_embeddings(email, embeddings_dir, photos_dir)
        if embeddings is None:
            result[email] = "sin rostros suficientes"
            continue
        target.save(email, embeddings)
        result[email] = f"subidas {len(embeddings)} huellas"
    return result


def main():
    parser = argparse.ArgumentParser(description="Sube las huellas locales a Firestore")
    parser.add_argument("--force", action="store_true",
                        help="reemplaza también a quien ya tiene huellas en Firestore")
    args = parser.parse_args()
    project_id = os.getenv("FIREBASE_PROJECT_ID", "banpapaya-app")
    target = face_store.FirestoreStore(project_id)
    print(f"Subiendo huellas a Firestore (proyecto {project_id})...")
    for email, status in migrate(target, force=args.force).items():
        print(f"  {email}: {status}")


if __name__ == "__main__":
    main()
