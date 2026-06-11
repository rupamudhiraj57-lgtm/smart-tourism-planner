from flask import Flask, send_from_directory, jsonify, request
import os
from flask_cors import CORS
from dotenv import load_dotenv
from pymongo import MongoClient
from utils.csv_loader import load_data
from models.models import init_db_indexes

from routes.recommend import recommend_bp
from routes.itinerary import itinerary_bp
from routes.weather import weather_bp
from routes.auth import auth_bp
from routes.trips import trips_bp
from routes.reviews import reviews_bp
from routes.wiki import wiki_bp
from routes.emergency import emergency_bp

load_dotenv()

app = Flask(__name__)
CORS(app)

# MongoDB connection
mongo_uri = os.getenv('MONGODB_URI') or 'mongodb://127.0.0.1:27017/smarttourism'
client = MongoClient(mongo_uri)
db = client.smarttourism

# Initialize database indexes for optimal query performance
init_db_indexes(db)

# TODO 7: Removed startup load_data() - now lazy per city
# Data loaded on-demand via get_data(city=...) in recommender

# Make db available to routes
app.config['db'] = db

# Register Blueprints
app.register_blueprint(recommend_bp, url_prefix='/api/recommend')
app.register_blueprint(itinerary_bp, url_prefix='/api/itinerary')
app.register_blueprint(weather_bp, url_prefix='/api/weather')
app.register_blueprint(auth_bp, url_prefix='/api/auth')
app.register_blueprint(trips_bp, url_prefix='/api/saved-trips')
app.register_blueprint(reviews_bp, url_prefix='/api/reviews')
app.register_blueprint(wiki_bp, url_prefix='/api/wiki')
app.register_blueprint(emergency_bp, url_prefix='/api/emergency')

@app.route('/api/geocode')
def geocode_proxy():
    from utils.geocode_city import geocode_location
    name = request.args.get('q', '')
    result = geocode_location(name)
    response = jsonify(result or {'success': False, 'message': 'Not found'})
    response.headers.add('Access-Control-Allow-Origin', '*')
    return response

@app.route('/api/test')
def test():
    return jsonify({'message': 'SmartTour backend running', 'time': 'now'})


@app.route('/')
def home():
    return send_from_directory('../frontend', 'index.html')

@app.route('/result.html')
def result_redirect():
    # Redirect singular result.html to plural results.html
    return send_from_directory('../frontend', 'results.html')

@app.route('/<path:path>')
def static_files(path):
    return send_from_directory('../frontend', path)

if __name__ == '__main__':
    app.run(debug=True)
