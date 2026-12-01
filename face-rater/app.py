"""Upload page:  python app.py  -> http://localhost:5000
Step 1: upload -> every detected face is numbered; tick the ones you want read.
Step 2: only the selected faces are analyzed (emotion %, plus 1-10/1-100 once a model is trained)."""
import io, base64, uuid
from collections import OrderedDict
from flask import Flask, request, render_template_string
from PIL import Image, ImageDraw
import features, rate
app = Flask(__name__)
CACHE = OrderedDict()          # token -> (faces, PIL image); in-memory, newest 20 uploads

def b64(im, q=85):
    buf = io.BytesIO(); im.save(buf, "JPEG", quality=q); return base64.b64encode(buf.getvalue()).decode()

BASE = """<!doctype html><meta name=viewport content="width=device-width,initial-scale=1"><title>Mock Check</title>
<style>body{font-family:system-ui;max-width:760px;margin:32px auto;padding:0 16px}
.card{border:1px solid #ddd;border-radius:8px;padding:12px;margin:10px 0}
.stage{position:relative;display:inline-block;max-width:100%}.stage img{max-width:100%;display:block}
.box{position:absolute;border:2px solid #aaa;border-radius:3px;cursor:pointer;box-sizing:border-box}
.box.on{border-color:#2c7;background:rgba(40,200,110,.18)}
.box span{position:absolute;top:-1px;left:-1px;background:#2c7;color:#fff;font:600 11px system-ui;padding:0 4px}
.box:not(.on) span{background:#888}
.faces{display:flex;flex-wrap:wrap;gap:8px;margin:12px 0}.f{border:2px solid #ddd;border-radius:8px;padding:4px;text-align:center;cursor:pointer;font-size:12px}
.f.on{border-color:#2c7}.f img{display:block;width:64px;height:64px;object-fit:cover;border-radius:4px}
.bar{display:flex;align-items:center;gap:8px;font-size:14px}.bar b{width:90px;font-weight:400}.bar i{flex:1;background:#eee;height:10px;border-radius:5px}.bar u{display:block;background:#4a7;height:10px;border-radius:5px}
</style><h2>Mock Check</h2><p style="color:#666">Entertainment only. Not a measure of anyone's worth; emotion % are estimates.</p>
{% if err %}<p style="color:#b00">{{err}}</p>{% endif %}
{% if mode=='pick' %}
<p><b>{{faces|length}} face{{'s' if faces|length!=1}} found.</b> Click a box or thumbnail to include / exclude it.</p>
<form method=post action="/analyze"><input type=hidden name=t value="{{t}}">
<div class=stage><img src="data:image/jpeg;base64,{{img}}">
{% for f in faces %}<div class="box on" data-i="{{f.i}}" style="left:{{f.l}}%;top:{{f.t}}%;width:{{f.w}}%;height:{{f.h}}%"><span>{{f.i}}</span></div>{% endfor %}</div>
<div class=faces>{% for f in faces %}<label class="f on" data-i="{{f.i}}"><input type=checkbox name=sel value="{{f.i}}" checked hidden><img src="data:image/jpeg;base64,{{f.thumb}}">#{{f.i}}</label>{% endfor %}</div>
<button type=button onclick="setAll(true)">Select all</button> <button type=button onclick="setAll(false)">Select none</button>
<button style="font-weight:600">Analyze selected</button></form>
<script>
const items=()=>document.querySelectorAll('[data-i]');
function sync(i,on){document.querySelectorAll('[data-i="'+i+'"]').forEach(e=>{e.classList.toggle('on',on);const c=e.querySelector('input');if(c)c.checked=on})}
function isOn(i){return document.querySelector('label[data-i="'+i+'"] input').checked}
items().forEach(e=>e.addEventListener('click',ev=>{ev.preventDefault();const i=e.dataset.i;sync(i,!isOn(i))}));
function setAll(v){items().forEach(e=>sync(e.dataset.i,v))}
</script>
{% elif mode=='result' %}
<div class=stage><img src="data:image/jpeg;base64,{{img}}"></div>
<p><a href="/?t={{t}}">&larr; Pick different faces</a> &middot; <a href="/">New photo</a></p>
{% for d in res %}<div class=card><b>Face {{d.face}}</b>{% if d.low_res %} <small style="color:#b60">small/low-res face - low confidence</small>{% endif %}
{% if d.rating %}<h2 style="margin:6px 0">{{d.rating.score_10}}/10 <small>({{d.rating.score_100}}/100)</small></h2>
<small style="color:#666">model held-out r={{d.rating.model_cv_r}}, n={{d.rating.trained_on}}</small>
{% else %}<p style="color:#888;margin:6px 0">Rating unavailable - model not trained yet.</p>{% endif %}
<p style="margin:6px 0">{% if d.age %}<b>Age:</b> ~{{d.age.estimate}} <small style="color:#666">(group {{d.age.group}}, {{d.age.group_conf}}% sure)</small> &nbsp; {% endif %}<b>Mood:</b> {{d.mood}}</p>
<p style="margin:4px 0;font-size:13px;color:#666">Emotions from a model trained on 10 human raters per face. Confusion (rough rule-based estimate): {{d.confusion}}/100</p>
{% for k,v in d.emotions.items() %}<div class=bar><b>{{k}}</b><i><u style="width:{{v}}%"></u></i><span style="width:48px;text-align:right">{{v}}%</span></div>{% endfor %}</div>{% endfor %}
{% else %}
<form method=post enctype=multipart/form-data><input type=file name=f accept="image/*" required> <button>Find faces</button></form>
{% endif %}"""

def pick_page(t):
    faces, pil = CACHE[t]; W, H = pil.size
    view = []
    for i, f in enumerate(faces, 1):
        x0, y0, x1, y1 = f["box"]; pad = (x1 - x0) * .15
        th = pil.crop((max(0, x0 - pad), max(0, y0 - pad), min(W, x1 + pad), min(H, y1 + pad))); th.thumbnail((128, 128))
        view.append(dict(i=i, thumb=b64(th), l=x0 / W * 100, t=y0 / H * 100, w=(x1 - x0) / W * 100, h=(y1 - y0) / H * 100))
    return render_template_string(BASE, mode="pick", t=t, faces=view, img=b64(pil))

@app.route("/", methods=["GET", "POST"])
def index():
    t = request.args.get("t")
    if request.method == "GET" and t in CACHE: return pick_page(t)
    if request.method == "POST":
        try:
            faces, pil = features.detect_faces(Image.open(io.BytesIO(request.files["f"].read())))
            if not faces: return render_template_string(BASE, mode="upload", err="No faces detected - try a clearer photo with faces turned toward the camera.")
            t = uuid.uuid4().hex; CACHE[t] = (faces, pil)
            while len(CACHE) > 20: CACHE.popitem(last=False)
            return pick_page(t)
        except Exception as e:
            return render_template_string(BASE, mode="upload", err=str(e))
    return render_template_string(BASE, mode="upload")

@app.route("/analyze", methods=["POST"])
def analyze():
    t = request.form.get("t")
    if t not in CACHE: return render_template_string(BASE, mode="upload", err="Session expired - please upload the photo again.")
    sel = {int(x) for x in request.form.getlist("sel")}
    if not sel: return pick_page(t)
    faces, pil = CACHE[t]
    res = rate.analyze_faces(faces, pil, sel)
    pil = pil.copy(); dr = ImageDraw.Draw(pil); lw = max(2, pil.width // 300)
    for d in res:
        x0, y0, x1, y1 = d["box"]; dr.rectangle((x0, y0, x1, y1), outline=(60, 200, 90), width=lw)
        dr.text((x0 + 4, y0 + 4), str(d["face"]), fill=(255, 255, 0))
    return render_template_string(BASE, mode="result", t=t, res=res, img=b64(pil))

if __name__ == "__main__": app.run(port=5000)
