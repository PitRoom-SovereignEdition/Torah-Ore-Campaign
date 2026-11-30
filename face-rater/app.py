"""Upload page:  python app.py  -> http://localhost:5000   (handles photos with several people)"""
import io, base64
from flask import Flask, request, render_template_string
from PIL import Image, ImageDraw
import rate
app = Flask(__name__)
PAGE = """<!doctype html><meta name=viewport content="width=device-width,initial-scale=1"><title>Mock Check</title>
<body style="font-family:system-ui;max-width:720px;margin:32px auto;padding:0 16px">
<h2>Mock Check</h2><p style="color:#666">Entertainment only. Not a measure of anyone's worth, and emotion % are estimates.</p>
<form method=post enctype=multipart/form-data><input type=file name=f accept="image/*" required> <button>Analyze</button></form>
{% if err %}<p style="color:#b00">{{err}}</p>{% endif %}
{% if img %}<img src="data:image/jpeg;base64,{{img}}" style="max-width:100%;margin:16px 0">{% endif %}
{% for d in res %}<div style="border:1px solid #ddd;border-radius:8px;padding:12px;margin:10px 0">
<b>Face {{d.face}}</b>{% if d.low_res %} <small style="color:#b60">small/low-res face - low confidence</small>{% endif %}
{% if d.rating %}<h2 style="margin:6px 0">{{d.rating.score_10}}/10 <small>({{d.rating.score_100}}/100)</small></h2>
<small style="color:#666">model held-out r={{d.rating.model_cv_r}}, n={{d.rating.trained_on}}</small>
{% else %}<p style="color:#888;margin:6px 0">Rating unavailable - model not trained yet.</p>{% endif %}
{% for k,v in d.emotions.items() %}<div style="display:flex;align-items:center;gap:8px;font-size:14px"><span style="width:90px">{{k}}</span>
<div style="flex:1;background:#eee;height:10px;border-radius:5px"><div style="width:{{v}}%;background:#4a7;height:10px;border-radius:5px"></div></div><span style="width:48px;text-align:right">{{v}}%</span></div>{% endfor %}
</div>{% endfor %}"""
@app.route("/", methods=["GET", "POST"])
def index():
    res, img, err = [], None, None
    if request.method == "POST":
        try:
            res, pil = rate.analyze(Image.open(io.BytesIO(request.files["f"].read())))
            if not res: err = "No faces detected - try a clearer photo with faces turned toward the camera."
            else:
                dr = ImageDraw.Draw(pil); lw = max(2, pil.width // 300)
                for d in res:
                    x0, y0, x1, y1 = d["box"]; dr.rectangle((x0, y0, x1, y1), outline=(60, 200, 90), width=lw)
                    dr.text((x0 + 4, y0 + 4), str(d["face"]), fill=(255, 255, 0))
                buf = io.BytesIO(); pil.save(buf, "JPEG", quality=85); img = base64.b64encode(buf.getvalue()).decode()
        except Exception as e: err = str(e)
    return render_template_string(PAGE, res=res, img=img, err=err)
if __name__ == "__main__": app.run(port=5000)
