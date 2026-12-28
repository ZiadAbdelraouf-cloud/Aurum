import sys
from .coach import read_pdf
if __name__=="__main__":
    text=read_pdf(sys.stdin.buffer.read(5000001)).strip()
    if not 20<=len(text)<=30000: sys.exit(2)
    sys.stdout.buffer.write(text.encode("utf-8"))

