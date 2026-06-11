// Trip planning functionality

document.addEventListener('DOMContentLoaded', function() {
    if (!requireAuth()) return;

    const form = document.getElementById('trip-form');
    if (form) {
        form.addEventListener('submit', handleTripSubmit);
    }

    // Update season display when month changes
    const monthSelect = document.getElementById('month');
    if (monthSelect) {
        monthSelect.addEventListener('change', updateSeasonDisplay);
        updateSeasonDisplay(); // Initial update
    }

    // Show/hide vehicle type based on own transport checkbox
    const hasOwnTransport = document.getElementById('hasOwnTransport');
    const vehicleGroup = document.getElementById('vehicle-group');
    if (hasOwnTransport && vehicleGroup) {
        hasOwnTransport.addEventListener('change', function() {
            vehicleGroup.style.display = this.checked ? 'block' : 'none';
        });
    }
});

function updateSeasonDisplay() {
    const monthSelect = document.getElementById('month');
    const seasonDisplay = document.getElementById('season-display');

    if (monthSelect && seasonDisplay) {
        const month = parseInt(monthSelect.value);
        const { season, emoji } = getSeasonFromMonth(month);
        seasonDisplay.innerHTML = `${emoji} Season: <strong>${season}</strong>`;
    }
}

function getSeasonFromMonth(month) {
    if ([12, 1, 2].includes(month)) return { season: 'winter', emoji: '❄️' };
    if ([3, 4, 5].includes(month)) return { season: 'spring', emoji: '🌸' };
    if ([6, 7, 8, 9].includes(month)) return { season: 'monsoon', emoji: '🌧️' };
    return { season: 'summer', emoji: '☀️' };
}
async function handleTripSubmit(e) {
    e.preventDefault();
    hideError();

    const formData = new FormData(e.target);
    const data = Object.fromEntries(formData);

    // Convert string values to appropriate types
    const month = parseInt(data.month);
    const seasonInfo = getSeasonFromMonth(month);

    const payload = {
        destination: data.destination,
        startingLocation: data.startingLocation,
        days: parseInt(data.days),
        budget: parseInt(data.budget),
        tripType: data.tripType,
        month,
        season: seasonInfo.season,
        travelers: parseInt(data.travelers),
        vehicleType: data.vehicleType,
        hasOwnTransport: data.hasOwnTransport === 'on',
    };

    // Validate required fields
    if (!payload.destination) {
        showError('Please enter a destination city.');
        return;
    }
    if (!payload.days || payload.days < 1) {
        showError('Please enter number of days.');
        return;
    }
    if (!payload.travelers || payload.travelers < 1) {
        showError('Travelers must be at least 1.');
        return;
    }

    const submitBtn = document.getElementById('submit-btn');
    showLoading(submitBtn, 'Generating itinerary...');

    try {
        // Add user ID if logged in
        const user = getCurrentUser();
        if (user) {
            payload.userId = user.user_id || user.id;
        }

        const response = await apiCall('/api/recommend', {
            method: 'POST',
            body: JSON.stringify(payload)
        });

        if (response.success) {
            // Store trip data in sessionStorage
            sessionStorage.setItem('tripData', JSON.stringify(response));
            window.location.href = 'results.html';
        } else {
            showError(response.message || 'No results found.');
        }
    } catch (error) {
        showError('Backend not responding. Is the server running?');
    } finally {
        hideLoading(submitBtn, 'Generate AI Itinerary');
    }
}