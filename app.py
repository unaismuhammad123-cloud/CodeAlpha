# backend/app.py
# Flask backend for LinguaAI Translation Tool

from flask import Flask, request, jsonify
from flask_cors import CORS
from Translator import translate_text
from history import HistoryManager

app = Flask(__name__)
CORS(app)  # Allow frontend HTML to call this API

history_mgr = HistoryManager()


@app.route("/")
def index():
    return jsonify({"status": "LinguaAI Backend Running ✅"})


@app.route("/translate", methods=["POST"])
def translate():
    """
    POST /translate
    Body: { "text": "Hello", "source": "en", "target": "es" }
    Returns: { "translated": "Hola", "detected": "en" }
    """
    data = request.get_json()

    if not data:
        return jsonify({"error": "No JSON body sent."}), 400

    text   = data.get("text", "").strip()
    source = data.get("source", "en")
    target = data.get("target", "es")

    if not text:
        return jsonify({"error": "Text is required."}), 400

    if len(text) > 5000:
        return jsonify({"error": "Text exceeds 5000 character limit."}), 400

    result = translate_text(text, source, target)

    if not result["success"]:
        return jsonify({"error": result["error"]}), 502

    # Save to history
    history_mgr.add(source, target, text, result["translated"])

    return jsonify({
        "translated": result["translated"],
        "detected":   result.get("detected"),
    })


@app.route("/history", methods=["GET"])
def get_history():
    """GET /history — Returns last 50 translations."""
    return jsonify(history_mgr.get_all())


@app.route("/history", methods=["DELETE"])
def clear_history():
    """DELETE /history — Clears all history."""
    history_mgr.clear()
    return jsonify({"message": "History cleared."})


if __name__ == "__main__":
    app.run(debug=True, port=5000)