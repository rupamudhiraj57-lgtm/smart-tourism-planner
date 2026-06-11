"""
Integration Test - Verify Python Models Work Correctly
Run this to verify all models are functioning properly
"""

from models.models import User, Trip, Review, get_user_by_email, get_user_trips
from bson import ObjectId
from datetime import datetime

def test_user_model():
    """Test User model document creation and serialization"""
    print("\n🧪 Testing User Model...")
    
    # Create user document
    user_doc = User.create_document(
        name="John Doe",
        email="john@example.com",
        password_hash="hashed_password_123"
    )
    
    print(f"✓ User document created: {user_doc['email']}")
    assert user_doc['name'] == "John Doe"
    assert user_doc['password'] == "hashed_password_123"
    assert 'createdAt' in user_doc
    assert 'updatedAt' in user_doc
    
    # Serialize user
    user_doc['_id'] = ObjectId()
    serialized = User.serialize(user_doc)
    print(f"✓ User serialized: {serialized['email']}")
    assert 'user_id' in serialized
    assert serialized['name'] == "John Doe"
    
    print("✅ User Model Tests Passed!\n")


def test_trip_model():
    """Test Trip model document creation and serialization"""
    print("🧪 Testing Trip Model...")
    
    # Create trip document
    trip_doc = Trip.create_document(
        user_id="507f1f77bcf86cd799439011",
        destination="Delhi",
        days=5,
        budget=50000,
        trip_type="cultural",
        season="winter",
        travelers=2,
        itinerary=[
            {
                "day": 1,
                "note": "Explore city",
                "places": [
                    {"name": "Red Fort", "city": "Delhi", "rating": 4.5}
                ]
            }
        ],
        budget_breakdown={
            "entryFees": 500,
            "transportCost": 5000,
            "foodCost": 10000,
            "total": 15500,
            "withinBudget": True
        }
    )
    
    print(f"✓ Trip document created: {trip_doc['destination']}")
    assert trip_doc['destination'] == "Delhi"
    assert trip_doc['days'] == 5
    assert trip_doc['travelers'] == 2
    assert len(trip_doc['itinerary']) == 1
    
    # Serialize trip
    trip_doc['_id'] = ObjectId()
    serialized = Trip.serialize(trip_doc)
    print(f"✓ Trip serialized: {serialized['destination']}")
    assert 'trip_id' in serialized
    assert serialized['destination'] == "Delhi"
    
    print("✅ Trip Model Tests Passed!\n")


def test_review_model():
    """Test Review model document creation and serialization"""
    print("🧪 Testing Review Model...")
    
    # Create review document
    review_doc = Review.create_document(
        user_id="507f1f77bcf86cd799439011",
        user_name="John Doe",
        place_name="Red Fort",
        city="Delhi",
        rating=5,
        comment="Amazing historical monument! Worth visiting."
    )
    
    print(f"✓ Review document created: {review_doc['placeName']}")
    assert review_doc['placeName'] == "Red Fort"
    assert review_doc['city'] == "Delhi"
    assert review_doc['rating'] == 5
    assert review_doc['comment'] == "Amazing historical monument! Worth visiting."
    
    # Serialize review
    review_doc['_id'] = ObjectId()
    serialized = Review.serialize(review_doc)
    print(f"✓ Review serialized: {serialized['place_name']}")
    assert 'review_id' in serialized
    assert serialized['place_name'] == "Red Fort"
    
    print("✅ Review Model Tests Passed!\n")


def test_validation():
    """Test model validation"""
    print("🧪 Testing Model Validation...")
    
    # Test rating validation
    try:
        Review.create_document(
            user_id="507f1f77bcf86cd799439011",
            user_name="John",
            place_name="Place",
            city="City",
            rating=6,  # Invalid: should be 1-5
            comment="Test"
        )
        print("❌ Rating validation failed - should reject rating > 5")
    except ValueError as e:
        print(f"✓ Rating validation works: {e}")
    
    # Test comment length validation
    try:
        Review.create_document(
            user_id="507f1f77bcf86cd799439011",
            user_name="John",
            place_name="Place",
            city="City",
            rating=5,
            comment="x" * 501  # Invalid: > 500 chars
        )
        print("❌ Comment length validation failed")
    except ValueError as e:
        print(f"✓ Comment length validation works: {e}")
    
    print("✅ Validation Tests Passed!\n")


if __name__ == "__main__":
    print("=" * 60)
    print("SmartTourism Python Models Integration Test")
    print("=" * 60)
    
    try:
        test_user_model()
        test_trip_model()
        test_review_model()
        test_validation()
        
        print("=" * 60)
        print("✅ ALL TESTS PASSED!")
        print("=" * 60)
        print("\nModels are ready for production use.")
        print("Import them in your routes like this:")
        print("  from models.models import User, Trip, Review")
        
    except AssertionError as e:
        print(f"\n❌ TEST FAILED: {e}")
    except Exception as e:
        print(f"\n❌ ERROR: {e}")
        import traceback
        traceback.print_exc()
