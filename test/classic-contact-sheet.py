"""Actual browser frames, assembled as a small visual review artifact."""
from PIL import Image,ImageDraw,ImageFont
from pathlib import Path
src=Path("test-artifacts/classic")
names=[("BOARD","board","board-answer"),("WORD","word","word-reveal"),("POPULAR","popular","popular-reveal"),("CLOSEST","closest","closest-reveal"),("QUIZ","quiz","quiz-reveal")]
for mode in ("intro","reveal"):
    canvas=Image.new("RGB",(1440,940),"#101722");d=ImageDraw.Draw(canvas)
    d.text((20,16),f"RUBOX BROADCAST / {mode.upper()} / actual 1920 x 1080 frames",fill="#fff2d6")
    for idx,(label,k,rev) in enumerate(names):
        x=20+(idx%2)*710;y=70+(idx//2)*283
        p=src/(f"{k}-intro-0-1920x1080.png" if mode=="intro" else f"1920x1080-{rev}.png")
        d.text((x,y),label,fill="#f9edda")
        if p.exists():
            im=Image.open(p).convert("RGB");im.thumbnail((680,248));canvas.paste(im,(x,y+20))
        else:d.text((x,y+50),"Frame not available",fill="#df9a98")
    src.mkdir(exist_ok=True,parents=True);canvas.save(src/f"contact-{mode}.jpg",quality=92)
