"""Tiny upload page:  python app.py  -> http://localhost:5000"""
import io
from flask import Flask, request, render_template_string
from PIL import Image
import rate
app = Flask(__name__)
PAGE = """<!doctype html><meta name=viewport content="width=device-width,initial-scale=1"><title>Mock Check</title>
<body style="font-family:system-ui;max-width:480px;margin:40px auto;padding:0 16px">
<h2>Mock Check</h2><p style="color:#666">Entertainment only. Not a measure of your worth.</p>
<form method=post enctype=multipart/form-data><input type=file name=f accept="image/*" required> <button>Rate</button></form>
{% if r %}<h1>{{r.score_10}}/10 &nbsp; <small>{{r.score_100}}/100</small></h1>
<p style="color:#666">Model accuracy on held-out data: r={{r.model_cv_r}} (n={{r.trained_on}})</p>{% endif %}
{% if err %}<p style="color:#b00">{{err}}</p>{% endif %}"""
@app.route("/", methods=["GET", "POST"])
def index():
    r = err = None
    if request.method == "POST":
        try:
            r = rate.rate(Image.open(io.BytesIO(request.files["f"].read())))
            if r is None: err = "No face detected - try a clearer, front-facing photo."
        except Exception as e: err = str(e)
    return render_template_string(PAGE, r=r, err=err)
if __name__ == "__main__": app.run(port=5000)
