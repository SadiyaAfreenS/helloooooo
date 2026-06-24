from flask import Flask

app = Flask(__name__)

@app.route("/")
def home():
    return """
    <h1 style="text-align:center;margin-top:100px;">
    🚀 NeonFriends Working Successfully
    </h1>
    """

if __name__ == "__main__":
    app.run(debug=True)