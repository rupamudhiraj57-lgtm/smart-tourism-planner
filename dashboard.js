// Dashboard functionality

document.addEventListener('DOMContentLoaded', function() {
    if (!requireAuth()) return;

    const user = getCurrentUser();
    updateUserInfo(user);
    fetchTrips(user.user_id || user.id);
});

function updateUserInfo(user) {
    document.getElementById('user-greeting').textContent = user.name.split(' ')[0];
    document.getElementById('user-email').textContent = user.email;
}

async function fetchTrips(userId) {
    const tripsLoading = document.getElementById('trips-loading');
    const noTrips = document.getElementById('no-trips');
    const tripsList = document.getElementById('trips-list');
    const tripsCount = document.getElementById('trips-count');

    tripsLoading.style.display = 'block';
    noTrips.style.display = 'none';
    tripsList.innerHTML = '';

    try {
        const response = await apiCall(`/api/saved-trips?userId=${userId}`);

        if (response.success) {
            const trips = response.data || [];
            tripsCount.textContent = trips.length;

            if (trips.length === 0) {
                noTrips.style.display = 'block';
            } else {
                trips.forEach(trip => {
                    const tripCard = createTripCard(trip);
                    tripsList.appendChild(tripCard);
                });
            }
        } else {
            console.error('Failed to fetch trips');
            noTrips.style.display = 'block';
        }
    } catch (error) {
        console.error('Error fetching trips:', error);
        noTrips.style.display = 'block';
    } finally {
        tripsLoading.style.display = 'none';
        if (window.lucide) window.lucide.createIcons();
    }
}

function createTripCard(trip) {
    const template = document.getElementById('trip-card-template');
    const card = template.content.cloneNode(true);

    // Badges
    const badges = [];
    badges.push(`<span class="badge">${trip.days} Days</span>`);
    badges.push(`<span class="badge" style="background: rgba(14, 165, 233, 0.1);">₹${(trip.budgetBreakdown?.total || trip.budget)?.toLocaleString() || '0'}</span>`);
    const placeCount = trip.itinerary?.reduce((total, day) => total + (day.places?.length || 0), 0) || 0;
    badges.push(`<span class="badge" style="background: rgba(16, 185, 129, 0.1); color: var(--secondary);">${placeCount} Places</span>`);
    card.querySelector('.trip-badges').innerHTML = badges.join('');

    // Destination
    card.querySelector('.trip-destination').textContent = trip.destination;

    // Interests
    const interests = trip.interests?.join(', ') || 'General Exploration';
    card.querySelector('.trip-interests').textContent = `Interests: ${interests}`;

    // View button
    const viewBtn = card.querySelector('.view-trip-btn');
    viewBtn.onclick = () => viewTrip(trip);

    // Delete button
    const deleteBtn = card.querySelector('.delete-trip-btn');
    deleteBtn.onclick = () => deleteTrip(trip._id, card);

    return card;
}

function viewTrip(trip) {
    // Build trip data for results page
    const tripData = buildTripData(trip);
    sessionStorage.setItem('tripData', JSON.stringify(tripData));
    window.location.href = 'results.html';
}

function buildTripData(trip) {
    if (trip.resultData && Object.keys(trip.resultData).length > 0) {
        return trip.resultData;
    }

    const itinerary = (trip.itinerary || []).map(day => ({
        ...day,
        places: (day.places || []).map(place => ({
            name: place.name || place.Name || place.City || place.city || place.description || place.Description || 'Unknown Place',
            city: place.city || place.City || place.destination || place.Destination || '',
            type: place.type || place.Type || '',
            description: place.description || place.Description || '',
            rating: place.rating ?? place.Rating ?? 4.0,
            entryFee: place.entryFee ?? place.EntryFee ?? 0,
            bestTime: place.bestTime || place.BestTime || '',
            image: place.image || place.Image || '',
            lat: place.lat ?? place.Lat ?? null,
            lon: place.lon ?? place.Lon ?? null,
            visitDuration: place.visitDuration ?? place.VisitDuration ?? 2,
            significance: place.significance || place.Type || place.type || '',
            matchPercent: place.matchPercent ?? null,
            weeklyOff: place.weeklyOff || 'None',
            dslrAllowed: place.dslrAllowed ?? true
        }))
    }));

    const totalPlaces = trip.totalPlaces ?? itinerary.reduce((sum, day) => sum + (day.places?.length || 0), 0);

    return {
        destination: trip.destination || 'Unknown',
        days: trip.days || 1,
        travelers: trip.travelers ?? 1,
        vehicleType: trip.vehicleType || 'petrol',
        hasOwnTransport: trip.hasOwnTransport ?? false,
        startingLocation: trip.startingLocation || null,
        tripType: trip.tripType || 'mixed',
        season: trip.season || 'winter',
        warning: trip.warning || null,
        totalPlaces,
        itinerary,
        budget: trip.budgetBreakdown ? {
            ...trip.budgetBreakdown,
            total: trip.budgetBreakdown.total ?? trip.budget ?? 0,
            entryFees: trip.budgetBreakdown.entryFees ?? 0,
            transportCost: trip.budgetBreakdown.transportCost ?? 0,
            foodCost: trip.budgetBreakdown.foodCost ?? 0,
            savings: trip.budgetBreakdown.savings ?? 0,
            distanceKm: trip.budgetBreakdown.distanceKm ?? 0,
            foodPerPersonPerDay: trip.budgetBreakdown.foodPerPersonPerDay ?? 0,
            perPersonCost: trip.budgetBreakdown.perPersonCost ?? 0,
            budgetTier: trip.budgetBreakdown.budgetTier || 'standard',
            breakdown: trip.budgetBreakdown.breakdown || [],
            carbon: trip.budgetBreakdown.carbon || { kg: 0, treesNeeded: 0 },
            fuel: trip.budgetBreakdown.fuel || { litresNeeded: 0, unit: 'L', ratePerUnit: 0 }
        } : { total: trip.budget ?? 0 },
        weather: trip.weather ? {
            current: {
                temperature: trip.weather.temperature ?? 0,
                condition: trip.weather.condition || '',
                humidity: trip.weather.humidity ?? 0,
                windSpeed: trip.weather.windSpeed ?? 0,
                icon: trip.weather.icon || ''
            }
        } : null
    };
}

async function deleteTrip(tripId, cardElement) {
    if (!confirm('Are you sure you want to delete this trip from your archive?')) return;

    try {
        const response = await apiCall(`/api/trip/${tripId}`, {
            method: 'DELETE'
        });

        if (response.success) {
            cardElement.remove();
            const tripsCount = document.getElementById('trips-count');
            const currentCount = parseInt(tripsCount.textContent) || 0;
            tripsCount.textContent = Math.max(0, currentCount - 1);

            // Show no trips message if no trips left
            const tripsList = document.getElementById('trips-list');
            if (tripsList.children.length === 0) {
                document.getElementById('no-trips').style.display = 'block';
            }
        } else {
            alert('Failed to delete trip.');
        }
    } catch (error) {
        alert('Failed to delete trip.');
        console.error('Trip deletion error:', error);
    }
}