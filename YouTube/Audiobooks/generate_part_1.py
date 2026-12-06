#!/usr/bin/env python3
"""Generate Part 1 of The Joke of Gods Audiobook using Kokoro TTS (af_heart)."""

import sys
from generate_audiobook import main

if __name__ == "__main__":
    sys.exit(main(["--part", "1", *sys.argv[1:]]))
