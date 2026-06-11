// Results page functionality

let tripData = null;
let currentDay = 1;
let map = null;
let routeMarkers = [];
let routeLine = null;
let emergencyMarkers = [];
let emergencyLastCenter = null;
const emergencyServiceCache = {};

document.addEventListener('DOMContentLoaded', function() {
    console.log('results.js DOMContentLoaded fired');
    const authCheck = requireAuth();
    console.log('requireAuth result:', authCheck);
    if (!authCheck) {
        console.log('User not authenticated, returning early');
        return;
    }
    console.log('Auth passed, calling loadTripData');
    loadTripData();
});

function loadTripData() {
    // Try to load from sessionStorage first
    let data = sessionStorage.getItem('tripData');
    console.log('Trip data from sessionStorage:', data ? 'Found' : 'Not found');

    if (data) {
        try {
            tripData = JSON.parse(data);
            console.log('Parsed trip data:', tripData);
            console.log('Itinerary length:', tripData.itinerary?.length);
            displayTripData();
        } catch (error) {
            console.error('Error parsing trip data:', error);
            showNoData();
        }
    } else {
        console.log('No trip data in sessionStorage, showing no data state');
        showNoData();
    }
}

function showNoData() {
    document.getElementById('loading-state').style.display = 'none';
    document.getElementById('results-content').style.display = 'none';
    document.getElementById('no-data-state').style.display = 'block';
}

function displayTripData() {
    console.log('displayTripData called');
    if (!tripData || !tripData.itinerary || tripData.itinerary.length === 0) {
        console.log('No itinerary data, showing no data state');
        console.log('tripData:', tripData);
        console.log('tripData.itinerary:', tripData?.itinerary);
        showNoData();
        return;
    }

    console.log('Displaying trip data for', tripData.destination);
    document.getElementById('loading-state').style.display = 'none';
    document.getElementById('results-content').style.display = 'block';

    // Update trip header
    updateTripHeader();

    // Update weather
    updateWeather();

    // Create day navigation
    createDayNavigation();

    // Display current day
    displayCurrentDay();

    // Initialize map
    initializeMap();

    // Update budget
    updateBudget();
}

function updateTripHeader() {
    console.log('updateTripHeader called with tripData:', tripData);
    const destination = tripData.destination || 'Unknown';
    const days = tripData.days || 1;
    const budget = tripData.budget || {};
    const totalPlaces = tripData.totalPlaces || tripData.itinerary.reduce((sum, day) => sum + (day.places?.length || 0), 0);

    console.log('Updating header: destination=%s, days=%d, totalPlaces=%d', destination, days, totalPlaces);
    
    document.getElementById('destination-title').textContent = destination;
    document.getElementById('trip-meta').innerHTML = `
        <span class="text-muted" style="display: flex; align-items: center; gap: 0.4rem;">
            <i data-lucide="calendar"></i> ${days} Days
        </span>
        <span class="text-muted" style="display: flex; align-items: center; gap: 0.4rem;">
            <i data-lucide="wallet"></i> ₹${(budget.total || 0).toLocaleString()}
        </span>
        <span class="text-muted" style="display: flex; align-items: center; gap: 0.4rem;">
            <i data-lucide="map-pin"></i> ${totalPlaces} places
        </span>
    `;

    const badges = [];
    if (tripData.tripType) badges.push(`<span class="badge">${tripData.tripType}</span>`);
    if (tripData.season) badges.push(`<span class="badge" style="background: rgba(16,185,129,0.1); color: var(--secondary);">${tripData.season}</span>`);
    if (tripData.travelers > 1) badges.push(`<span class="badge">👥 ${tripData.travelers} travelers</span>`);

    document.getElementById('trip-badges').innerHTML = badges.join('');

    // Re-initialize icons
    if (window.lucide) window.lucide.createIcons();
}

async function updateWeather() {
    let weather = tripData.weather;

    // Fallback: Fetch directly from free Open-Meteo API if backend weather is missing
    if (!weather || !weather.current) {
        try {
            const destination = tripData.destination || 'India';
            const geoRes = await fetch(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(destination)}&count=1`);
            const geoData = await geoRes.json();

            if (geoData.results && geoData.results.length > 0) {
                const { latitude, longitude } = geoData.results[0];
                const weatherRes = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${latitude}&longitude=${longitude}&current=temperature_2m,relative_humidity_2m,wind_speed_10m,weather_code`);
                const weatherData = await weatherRes.json();

                if (weatherData.current) {
                    const code = weatherData.current.weather_code;
                    const isRainy = [51,53,55,61,63,65,71,73,75,95,96,99].includes(code);
                    const isCloudy = [2,3,45,48].includes(code);
                    
                    weather = {
                        current: {
                            temperature: Math.round(weatherData.current.temperature_2m),
                            condition: isRainy ? 'Rainy' : (isCloudy ? 'Cloudy' : 'Clear'),
                            icon: isRainy ? '🌧️' : (isCloudy ? '⛅' : '☀️'),
                            humidity: weatherData.current.relative_humidity_2m,
                            windSpeed: weatherData.current.wind_speed_10m
                        }
                    };
                }
            }
        } catch (e) {
            console.error('Failed to fetch fallback weather:', e);
        }
    }

    if (!weather?.current) return;

    const weatherWidget = document.getElementById('weather-widget');
    weatherWidget.style.display = 'block';

    document.getElementById('weather-icon').textContent = weather.current.icon || '☀️';
    document.getElementById('weather-temp').textContent = `${weather.current.temperature}°C`;
    document.getElementById('weather-condition').textContent = weather.current.condition;
    document.getElementById('humidity').textContent = `${weather.current.humidity}%`;
    document.getElementById('wind-speed').textContent = `${weather.current.windSpeed} m/s`;

    // Enhanced Weather alert - always shows something
    const temp = weather.current.temperature;
    const humidity = weather.current.humidity || 0;
    const wind = weather.current.windSpeed || 0;
    const condition = weather.current.condition?.toLowerCase() || '';
    
    // Check forecast for upcoming bad weather
    let forecastAlerts = [];
    if (weather.forecast?.length > 0) {
        weather.forecast.forEach((day, index) => {
            const dayCondition = day.condition?.toLowerCase() || '';
            const dayTemp = day.maxTemp;
            if (dayTemp > 38) {
                forecastAlerts.push({ type: 'danger', icon: '🌡️', msg: `Extreme heat (${dayTemp}°C) expected in ${index + 1} day(s). Plan indoor activities.` });
            } else if (dayTemp > 35) {
                forecastAlerts.push({ type: 'warning', icon: '🔥', msg: `Hot weather (${dayTemp}°C) expected in ${index + 1} day(s). Stay hydrated.` });
            } else if (dayTemp < 10) {
                forecastAlerts.push({ type: 'info', icon: '🧥', msg: `Cold weather (${dayTemp}°C) expected in ${index + 1} day(s). Pack warm clothes.` });
            }
            if (dayCondition.includes('rain') || dayCondition.includes('shower') || dayCondition.includes('thunderstorm') || dayCondition.includes('storm')) {
                forecastAlerts.push({ type: 'warning', icon: '🌧️', msg: `Rain/thunderstorm expected in ${index + 1} day(s). Carry rain gear.` });
            } else if (dayCondition.includes('snow') || dayCondition.includes('hail')) {
                forecastAlerts.push({ type: 'warning', icon: '❄️', msg: `Snow/hail expected in ${index + 1} day(s). Check road conditions.` });
            }
        });
    }
    
    console.log('Weather data for alert:', { temp, humidity, wind, condition, forecastAlerts }); // Debug log
    
    let alert = { type: 'success', icon: '✅', msg: `Good weather ahead (${temp || '?'}°C)! Enjoy your trip.` };
    
    // Prioritize forecast alerts over current weather alerts
    if (forecastAlerts.length > 0) {
        // Show the most severe forecast alert
        const severeOrder = { danger: 4, warning: 3, info: 2, success: 1 };
        forecastAlerts.sort((a, b) => severeOrder[b.type] - severeOrder[a.type]);
        alert = forecastAlerts[0];
    } else if (!temp && temp !== 0) {
        alert = { type: 'warning', icon: 'ℹ️', msg: 'Weather data unavailable. Check local forecast.' };
    } else if (temp > 38) {
        alert = { type: 'danger', icon: '🌡️', msg: `Extreme heat (${temp}°C). Visit indoor places first, carry water.` };
    } else if (temp > 35) {
        alert = { type: 'warning', icon: '🔥', msg: `Hot weather (${temp}°C). Stay hydrated & avoid midday sun.` };
    } else if (temp < 10) {
        alert = { type: 'info', icon: '🧥', msg: `Cold weather (${temp}°C). Carry warm clothes.` };
    } else if (temp < 15) {
        alert = { type: 'info', icon: '❄️', msg: `Cool weather (${temp}°C). Light jacket recommended.` };
    } else if (humidity > 80) {
        alert = { type: 'warning', icon: '💧', msg: `High humidity (${humidity}%). Expect muggy conditions.` };
    } else if (wind > 15) {
        alert = { type: 'warning', icon: '🌪️', msg: `Windy (${Math.round(wind)} m/s). Hold onto hats!` };
    } else if (condition.includes('rain') || condition.includes('shower') || condition.includes('thunderstorm') || condition.includes('storm')) {
        alert = { type: 'warning', icon: '🌧️', msg: `Rain/thunderstorm expected. Carry umbrella or raincoat.` };
    } else if (condition.includes('snow') || condition.includes('hail')) {
        alert = { type: 'warning', icon: '❄️', msg: `Snow/hail expected. Check road conditions.` };
    }
    
    // Dynamic styling based on alert type
    const alertEl = document.getElementById('weather-alert');
    const styles = {
        success: { bg: 'rgba(16,185,129,0.1)', color: '#166534', border: 'rgba(16,185,129,0.2)' },
        info:    { bg: 'rgba(14,165,233,0.1)', color: '#0369a1', border: 'rgba(14,165,233,0.2)' },
        warning: { bg: 'rgba(245,158,11,0.1)', color: '#b45309', border: 'rgba(245,158,11,0.2)' },
        danger:  { bg: 'rgba(239,68,68,0.1)',  color: '#dc2626', border: 'rgba(239,68,68,0.2)' }
    };
    const s = styles[alert.type] || styles.success;
    alertEl.style.background = s.bg;
    alertEl.style.color = s.color;
    alertEl.style.border = `1px solid ${s.border}`;
    
    document.getElementById('weather-alert-icon').textContent = alert.icon;
    document.getElementById('weather-alert-msg').textContent = alert.msg;
    document.getElementById('weather-alert').style.display = 'flex';
    
    console.log('Weather alert shown:', alert.msg);

    // Forecast
    if (weather.forecast?.length > 0) {
        document.getElementById('weather-forecast').style.display = 'block';
        const forecastGrid = document.getElementById('forecast-grid');
        forecastGrid.innerHTML = weather.forecast.map(day => `
            <div style="text-align: center; padding: 0.75rem; border-radius: var(--radius); background: rgba(14,165,233,0.05);">
                <div class="text-muted" style="font-size: 0.75rem;">
                    ${new Date(day.date).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric' })}
                </div>
                <div style="font-size: 1.4rem;">${day.icon || '☀️'}</div>
                <div style="font-weight: 600; font-size: 0.9rem;">${day.maxTemp}°</div>
                <div class="text-muted" style="font-size: 0.75rem;">${day.minTemp}°</div>
            </div>
        `).join('');
    }
}

function createDayNavigation() {
    const nav = document.getElementById('day-navigation');
    nav.innerHTML = '';

    tripData.itinerary.forEach(day => {
        const btn = document.createElement('button');
        btn.className = currentDay === day.day ? 'btn btn-primary' : 'btn btn-outline btn-glass';
        btn.style.padding = '0.4rem 1rem';
        btn.style.fontSize = '0.9rem';
        btn.textContent = `Day ${day.day}`;
        if ((day.places?.length || 0) === 0) {
            btn.innerHTML += '<span style="margin-left: 4px; font-size: 0.7rem;">🆓</span>';
        }
        btn.onclick = () => setCurrentDay(day.day);
        nav.appendChild(btn);
    });
}

function setCurrentDay(day) {
    currentDay = day;
    createDayNavigation();
    displayCurrentDay();
    updateMap();
}

function displayCurrentDay() {
    console.log('displayCurrentDay called, currentDay:', currentDay);
    console.log('Available days in itinerary:', tripData.itinerary.map(d => d.day));
    
    const day = tripData.itinerary.find(d => d.day === currentDay) || tripData.itinerary[0] || {};
    console.log('Current day data:', day);
    
    document.getElementById('day-title').textContent = `Day ${currentDay} — ${tripData.destination}`;

    const freeDayNote = document.getElementById('free-day-note');
    const placesList = document.getElementById('places-list');

    if (day.note && (day.places?.length || 0) === 0) {
        console.log('Showing free day note');
        freeDayNote.style.display = 'block';
        document.getElementById('free-day-text').textContent = day.note;
        placesList.innerHTML = '';
    } else {
        console.log('Showing places:', day.places?.length || 0);
        freeDayNote.style.display = 'none';
        displayPlaces(day.places || []);
    }
}

function displayPlaces(places) {
    const placesList = document.getElementById('places-list');
    console.log('displayPlaces called with', places.length, 'places');
    console.log('places-list element:', placesList);
    placesList.innerHTML = '';

    places.forEach((place, idx) => {
        console.log(`Creating card for place ${idx + 1}:`, place.name);
        const placeCard = createPlaceCard(place, idx);
        placesList.appendChild(placeCard);
    });

    // Re-initialize icons
    if (window.lucide) window.lucide.createIcons();
    console.log('Places displayed, lucide icons initialized');
}

function createPlaceCard(place, idx) {
    const template = document.getElementById('place-card-template');
    const fragment = template.content.cloneNode(true);
    const card = fragment.querySelector('.place-card');
    if (!card) {
        console.error('Place card template element not found');
        return document.createDocumentFragment();
    }

    // Number badge
    card.querySelector('.place-number').textContent = idx + 1;

    // Title
    const title = place.name || place.city || place.description?.split('.')[0] || 'Unknown Place';
    card.querySelector('.place-title').textContent = title;

    // Badges
    const badges = [];
    badges.push(`<span class="badge"><i data-lucide="star"></i> ${place.rating || 4.0}</span>`);
    const entryFee = place.entryFee !== undefined ? place.entryFee : (place.entranceFee || 0);
    badges.push(`<span class="badge" style="background: rgba(16,185,129,0.1); color: var(--secondary);"><i data-lucide="ticket"></i> ${entryFee === 0 ? 'Free' : `₹${entryFee}`}</span>`);
    if (place.significance) {
        badges.push(`<span class="badge" style="background: rgba(14,165,233,0.08); color: var(--primary); font-size: 0.72rem;">${place.significance}</span>`);
    }
    card.querySelector('.place-badges').innerHTML = badges.join('');

    // Match score
    if (place.matchPercent !== undefined) {
        card.querySelector('.place-match').style.display = 'block';
        const matchBar = card.querySelector('.match-bar-fill div');
        matchBar.style.width = `${place.matchPercent}%`;
        card.querySelector('.match-percent').textContent = `${place.matchPercent}%`;
    }

    // Meta info
    const meta = [];
    meta.push(`<span class="text-muted" style="font-size: 0.8rem; display: flex; gap: 0.3rem; align-items: center;"><i data-lucide="clock"></i> ${place.visitDuration || 1.5}h visit</span>`);
    meta.push(`<span class="text-muted" style="font-size: 0.8rem;">🕐 Best: ${place.bestTime || 'Anytime'}</span>`);
    if (place.dslrAllowed === false) {
        meta.push(`<span style="font-size: 0.8rem; color: var(--error);">📷 No DSLR</span>`);
    }
    card.querySelector('.place-meta').innerHTML = meta.join('');

    // Description
    const desc = place.description || 'No description available.';
    const shortDesc = desc.length > 120 ? desc.slice(0, 120) + '...' : desc;
    card.querySelector('.place-description').textContent = shortDesc;

    // Expand button
    const expandBtn = card.querySelector('.expand-btn');
    if (desc.length > 120) {
        expandBtn.style.display = 'flex';
        expandBtn.onclick = function() {
            const descEl = card.querySelector('.place-description');
            const isExpanded = descEl.textContent === desc;
            descEl.textContent = isExpanded ? shortDesc : desc;
            this.querySelector('i').setAttribute('data-lucide', isExpanded ? 'chevron-down' : 'chevron-up');
            this.querySelector('span').textContent = isExpanded ? 'Read more' : 'Less';
            if (window.lucide) window.lucide.createIcons();
        };
    }

    // Wiki section
    const wikiBtn = card.querySelector('.wiki-btn');
    if (wikiBtn) {
        wikiBtn.dataset.placeName = place.name || place.city || 'Unknown Place';
        wikiBtn.onclick = function(event) {
            event.preventDefault();
            event.stopPropagation();
            const parentCard = this.closest('.place-card');
            const placeName = this.dataset.placeName;
            loadWikipedia(placeName, parentCard);
        };
    }

    // Reviews section
    const writeReviewBtn = card.querySelector('.write-review-btn');
    const reviewForm = card.querySelector('.review-form');
    const starRating = card.querySelector('.star-rating');
    const reviewComment = card.querySelector('.review-comment');
    const charCount = card.querySelector('.char-count');
    const submitReviewBtn = card.querySelector('.submit-review-btn');

    if (writeReviewBtn && reviewForm) {
        writeReviewBtn.onclick = function() {
            const isVisible = reviewForm.style.display !== 'none';
            reviewForm.style.display = isVisible ? 'none' : 'block';
            const icon = this.querySelector('i');
            const span = this.querySelector('span');
            if (icon) icon.setAttribute('data-lucide', isVisible ? 'plus' : 'x');
            if (span) span.textContent = isVisible ? '+ Write Review' : 'Cancel';
            if (window.lucide) window.lucide.createIcons();
        };
    }

    if (starRating) {
        starRating.querySelectorAll('span').forEach((star, i) => {
            star.style.cursor = 'pointer';
            star.onclick = function() {
                starRating.querySelectorAll('span').forEach((s, j) => {
                    s.classList.toggle('active', j <= i);
                });
            };
        });
    }

    if (reviewComment && charCount) {
        reviewComment.addEventListener('input', function() {
            charCount.textContent = `${this.value.length}/500`;
        });
    }

    if (submitReviewBtn) {
        submitReviewBtn.onclick = function(event) {
            const reviewCard = this.closest('.place-card') || card;
            submitReview(place, reviewCard);
        };
    }

    loadReviews(place, card);

    return card;
}

async function loadWikipedia(placeName, card) {
    if (!card) {
        console.error('Card element not provided to loadWikipedia');
        return;
    }

    const wikiBtn = card.querySelector('.wiki-btn');
    const wikiContent = card.querySelector('.wiki-content');

    if (!wikiBtn) {
        console.error('Wikipedia button not found in card');
        return;
    }

    if (!wikiContent) {
        console.error('Wikipedia content element not found in card');
        return;
    }

    const spanEl = wikiBtn.querySelector('span');
    if (!spanEl) {
        console.error('Span element not found in wiki button');
        return;
    }

    spanEl.textContent = 'Loading...';
    wikiBtn.disabled = true;

    try {
            // Call Wikipedia's public API directly to avoid backend CORS/missing endpoint issues
            const response = await fetch(`https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(placeName)}`);
            if (response.ok) {
                const wiki = await response.json();
            wikiContent.innerHTML = `
                    ${wiki.thumbnail ? `<img src="${wiki.thumbnail.source}" alt="${placeName}" style="width: 100%; max-height: 140px; object-fit: cover; border-radius: var(--radius); margin-bottom: 0.5rem;" />` : ''}
                <p style="font-size: 0.82rem; color: var(--text-muted); line-height: 1.6;">
                        ${wiki.extract?.slice(0, 350)}${wiki.extract?.length > 350 ? '...' : ''}
                </p>
                    ${wiki.content_urls?.desktop?.page ? `<a href="${wiki.content_urls.desktop.page}" target="_blank" rel="noopener noreferrer" style="font-size: 0.78rem; color: var(--primary); display: inline-flex; align-items: center; gap: 0.2rem; margin-top: 0.25rem; text-decoration: none;"><i data-lucide="external-link"></i> Read full article on Wikipedia</a>` : ''}
            `;
            wikiContent.style.display = 'block';
            spanEl.textContent = 'Wikipedia loaded ✓';
        } else {
            spanEl.textContent = 'No Wikipedia data';
        }
    } catch (error) {
        console.error('Failed to load Wikipedia:', error);
        spanEl.textContent = 'Load Wikipedia info';
    } finally {
        wikiBtn.disabled = false;
        if (window.lucide) window.lucide.createIcons();
    }
}

async function loadReviews(place, card) {
    if (!card) {
        console.error('Card element not provided to loadReviews');
        return;
    }

    const reviewsList = card.querySelector('.reviews-list');
    const avgRatingEl = card.querySelector('.avg-rating');

    if (!reviewsList) {
        console.error('Reviews list element not found');
        return;
    }

    try {
        const placeQuery = encodeURIComponent(place.name || place.city || 'Unknown Place');
        const response = await apiCall(`/api/reviews/${placeQuery}`);

        if (response.success) {
            const reviews = response.reviews || [];
            const avgRating = response.avgRating;

            if (avgRating && avgRatingEl) {
                avgRatingEl.textContent = `★ ${avgRating}`;
                avgRatingEl.style.display = 'inline';
            }

            reviewsList.innerHTML = reviews.length === 0
                ? '<p style="font-size: 0.8rem; color: var(--text-muted);">No reviews yet. Be the first to review!</p>'
                : reviews.map(review => `
                    <div class="review-item">
                        <div style="display: flex; justify-content: space-between; align-items: flex-start;">
                            <div>
                                <span class="review-author" style="font-weight: 600; font-size: 0.85rem;">${review.userName}</span>
                                <span class="review-rating" style="color: #f59e0b; margin-left: 0.5rem; font-size: 0.85rem;">${'★'.repeat(review.rating)}${'☆'.repeat(5 - review.rating)}</span>
                            </div>
                            <div style="display: flex; align-items: center; gap: 0.5rem;">
                                <span class="review-date" style="font-size: 0.72rem; color: var(--text-muted);">${new Date(review.createdAt).toLocaleDateString('en-IN')}</span>
                                ${getCurrentUser()?.user_id === review.userId ? '<button class="delete-review-btn btn-icon" style="color: var(--error); padding: 0;" onclick="deleteReview(\'" + review._id + "\', this.closest(\'.review-item\'))><i data-lucide="trash-2"></i></button>' : ''}
                            </div>
                        </div>
                        <p class="review-text" style="font-size: 0.82rem; color: var(--text-muted); margin-top: 0.25rem; line-height: 1.4;">${review.comment}</p>
                    </div>
                `).join('');
        }
    } catch (error) {
        console.error('Failed to load reviews:', error);
    }

    if (window.lucide) window.lucide.createIcons();
}

async function submitReview(place, card) {
    const user = getCurrentUser();
    if (!user) {
        alert('Please login to submit a review.');
        return;
    }

    if (!card) {
        console.error('Card element not provided to submitReview');
        return;
    }

    const rating = card.querySelectorAll('.star-rating .active').length;
    const commentEl = card.querySelector('.review-comment');
    if (!commentEl) {
        console.error('Review comment element not found');
        alert('Review form not found. Please try again.');
        return;
    }
    const comment = commentEl.value.trim();

    if (!rating) {
        alert('Please select a star rating.');
        return;
    }
    if (!comment) {
        alert('Please write a comment.');
        return;
    }

    const submitBtn = card.querySelector('.submit-review-btn');
    if (!submitBtn) {
        console.error('Submit button not found');
        return;
    }
    const originalText = submitBtn.textContent;
    submitBtn.textContent = 'Submitting...';
    submitBtn.disabled = true;

    try {
        const placeName = place.name || place.city || 'Unknown Place';
        const response = await apiCall('/api/reviews', {
            method: 'POST',
            body: JSON.stringify({
                userId: user.user_id,
                userName: user.name,
                placeName,
                city: place.city,
                rating,
                comment
            })
        });

        if (response.success) {
            const commentEl = card.querySelector('.review-comment');
            if (commentEl) commentEl.value = '';

            const starRating = card.querySelector('.star-rating');
            if (starRating) {
                starRating.querySelectorAll('span').forEach(s => s.classList.remove('active'));
            }

            const reviewForm = card.querySelector('.review-form');
            if (reviewForm) reviewForm.style.display = 'none';

            const writeReviewBtn = card.querySelector('.write-review-btn');
            if (writeReviewBtn) {
                const btnSpan = writeReviewBtn.querySelector('span');
                if (btnSpan) btnSpan.textContent = '+ Write Review';

                const btnIcon = writeReviewBtn.querySelector('i');
                if (btnIcon) btnIcon.setAttribute('data-lucide', 'plus');
            }

            loadReviews(place, card);
        } else {
            alert('Failed to submit review. Please try again.');
        }
    } catch (error) {
        alert('Failed to submit review. Please try again.');
        console.error('Review submission error:', error);
    } finally {
        submitBtn.textContent = originalText;
        submitBtn.disabled = false;
        if (window.lucide) window.lucide.createIcons();
    }
}

async function deleteReview(reviewId, reviewElement) {
    if (!reviewId || reviewId === 'undefined' || reviewId === 'null') {
        console.error('Invalid reviewId:', reviewId);
        alert('Invalid review ID');
        return;
    }

    if (!confirm('Delete this review?')) return;

    try {
        const user = getCurrentUser();
        if (!user || !user.user_id) {
            alert('Please login to delete reviews.');
            return;
        }

        const response = await apiCall(`/api/reviews/${reviewId}`, {
            method: 'DELETE',
            body: JSON.stringify({ userId: user.user_id })
        });

        if (response.success) {
            reviewElement.remove();
            alert('Review deleted successfully.');
        } else {
            alert(`Failed to delete review: ${response.message || 'Unknown error'}`);
        }
    } catch (error) {
        alert('Failed to delete review. Please try again.');
        console.error('Review deletion error:', error);
    }
}

function initializeMap() {
    const mapContainer = document.getElementById('map');
    if (!mapContainer) return;

    // Fix Leaflet's default marker icon path issue
    delete L.Icon.Default.prototype._getIconUrl;
    L.Icon.Default.mergeOptions({
        iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
        iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
        shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
    });

    // Default center (can be updated based on places)
    const defaultCenter = [20.5937, 78.9629]; // Center of India

        // Remove existing map instance if it exists
        if (map) {
            map.remove();
        }

    map = L.map('map').setView(defaultCenter, 5);

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '© OpenStreetMap contributors'
    }).addTo(map);

        // Fix Leaflet rendering bug when container is initially hidden (display: none)
        setTimeout(() => {
            map.invalidateSize();
            updateMap();
        }, 100);
}

async function updateMap() {
    if (!map) return;

    // Clear existing markers
    map.eachLayer(layer => {
        if (layer instanceof L.Marker) {
            map.removeLayer(layer);
        }
    });

    if (!tripData?.itinerary) return;

    const day = tripData.itinerary.find(d => d.day === currentDay);
    if (!day?.places) return;

    // Remove previous route layers cleanly without removing the base tile layer.
    routeMarkers.forEach(marker => map.removeLayer(marker));
    routeMarkers = [];
    if (routeLine) {
        map.removeLayer(routeLine);
        routeLine = null;
    }
    emergencyMarkers.forEach(marker => map.removeLayer(marker));
    emergencyMarkers = [];

    const routeBounds = [];
    const routePoints = [];
    const placeCoords = [];

    day.places.forEach((place, idx) => {
        const lat = parseFloat(place.lat || place.latitude);
        const lon = parseFloat(place.lon || place.lng || place.longitude);

        if (!isNaN(lat) && !isNaN(lon)) {
            const numberIcon = L.divIcon({
                className: 'number-marker',
                html: `<div class="number-marker-badge">${idx + 1}</div>`,
                iconSize: [30, 42],
                iconAnchor: [15, 42]
            });

            const marker = L.marker([lat, lon], { icon: numberIcon })
                .addTo(map)
                .bindPopup(`<b>${idx + 1}. ${place.name || place.city}</b><br>${place.description || ''}`);

            routeMarkers.push(marker);
            routePoints.push([lat, lon]);
            routeBounds.push([lat, lon]);
            placeCoords.push({ lat, lon });
        }
    });

    if (routePoints.length > 1) {
        routeLine = L.polyline(routePoints, {
            color: '#2563eb',
            weight: 4,
            opacity: 0.85,
            dashArray: '8,6'
        }).addTo(map);
    }

    const serviceBounds = await fetchEmergencyServicesForPlaces(placeCoords);
    const allBounds = routeBounds.concat(serviceBounds);

    if (allBounds.length > 0) {
        map.fitBounds(allBounds, { padding: [24, 24] });
    } else if (routeBounds.length > 0) {
        map.fitBounds(routeBounds, { padding: [24, 24] });
    }
}

async function fetchEmergencyServicesForPlaces(placeCoords) {
    const summaryEl = document.getElementById('emergency-summary');
    if (!summaryEl) return [];

    if (!placeCoords || placeCoords.length === 0) {
        setEmergencySummary({ error: 'No route stops have valid coordinates.' });
        return [];
    }

    summaryEl.style.display = 'flex';
    summaryEl.textContent = 'Searching nearby emergency services along the route...';

    const uniqueServices = new Map();
    const serviceBounds = [];

    for (const { lat, lon } of placeCoords) {
        const cacheKey = `${lat.toFixed(5)}_${lon.toFixed(5)}`;
        let data = emergencyServiceCache[cacheKey];

        if (!data) {
            try {
                const res = await fetch(`/api/emergency?lat=${encodeURIComponent(lat)}&lon=${encodeURIComponent(lon)}`);
                const json = await res.json();
                if (!json.success) {
                    data = { hospitals: [], police: [] };
                } else {
                    data = {
                        hospitals: Array.isArray(json.hospitals) ? json.hospitals : [],
                        police: Array.isArray(json.police) ? json.police : []
                    };
                }
            } catch (error) {
                console.error('Emergency fetch failed for stop', lat, lon, error);
                data = { hospitals: [], police: [] };
            }
            emergencyServiceCache[cacheKey] = data;
        }

        [...data.hospitals, ...data.police].forEach(service => {
            const latS = parseFloat(service.lat);
            const lonS = parseFloat(service.lon);
            if (isNaN(latS) || isNaN(lonS)) return;

            const id = `${service.type}:${service.name}:${latS.toFixed(5)}:${lonS.toFixed(5)}`;
            if (uniqueServices.has(id)) return;
            uniqueServices.set(id, { ...service, lat: latS, lon: lonS });
            serviceBounds.push([latS, lonS]);
        });
    }

    const services = Array.from(uniqueServices.values());
    setEmergencySummary({
        hospitals: services.filter(s => s.type === 'hospital'),
        police: services.filter(s => s.type === 'police')
    });
    addEmergencyMarkers(services);

    return serviceBounds;
}

function addEmergencyMarkers(services) {
    services.forEach(service => {
        const lat = parseFloat(service.lat);
        const lon = parseFloat(service.lon);
        if (isNaN(lat) || isNaN(lon)) return;

        const iconHtml = service.type === 'police' ? '👮' : '🏥';
        const bubbleColor = service.type === 'police' ? '#f59e0b' : '#dc2626';

        const serviceIcon = L.divIcon({
            className: 'emergency-marker',
            html: `<div style="background:${bubbleColor};" class="emergency-marker-badge">${iconHtml}</div>`,
            iconSize: [30, 30],
            iconAnchor: [15, 15]
        });

        const marker = L.marker([lat, lon], { icon: serviceIcon })
            .addTo(map)
            .bindPopup(`<strong>${service.name}</strong><br>${service.type === 'police' ? 'Police station' : 'Hospital / Clinic'}`);

        emergencyMarkers.push(marker);
    });
}

function setEmergencySummary({ hospitals = [], police = [], error }) {
    const summaryEl = document.getElementById('emergency-summary');
    if (!summaryEl) return;

    if (error) {
        summaryEl.innerHTML = `<span>⚠️ ${error}</span>`;
        summaryEl.style.background = 'rgba(248,208,196,0.9)';
        summaryEl.style.color = '#991b1b';
        return;
    }

    const hospitalCount = hospitals.length;
    const policeCount = police.length;
    const parts = [];
    if (hospitalCount > 0) parts.push(`<span>🏥 ${hospitalCount} hospital${hospitalCount === 1 ? '' : 's'}</span>`);
    if (policeCount > 0) parts.push(`<span>👮 ${policeCount} police station${policeCount === 1 ? '' : 's'}</span>`);
    if (parts.length === 0) {
        summaryEl.innerHTML = `<span>⚠️ No emergency services found along the current route.</span>`;
    } else {
        summaryEl.innerHTML = `${parts.join(' · ')} <span style="margin-left:auto; font-weight:600;">Along today’s route</span>`;
    }
}

function updateBudget() {
    const budget = tripData.budget || {};
    const budgetCard = document.getElementById('budget-card');
    if (!budgetCard) return;

    const withinBudget = budget.withinBudget;
    const savings = budget.savings || 0;

    const items = [
        { label: 'Total Budget', value: budget.total || 0, bold: true },
        { label: 'Entry Fees', value: budget.entryFees || 0 },
        { label: 'Transport Cost', value: budget.transportCost || 0 },
        { label: 'Food Cost', value: budget.foodCost || 0 },
        { label: 'Savings', value: savings }
    ];

    const fuelDetails = budget.fuel ? `
        <div style="margin-top: 1rem; padding: 0.85rem; border-radius: var(--radius); background: rgba(16,185,129,0.05); border: 1px solid rgba(16,185,129,0.15);">
            <div style="font-weight: 600; margin-bottom: 0.35rem;">Fuel details</div>
            <div style="font-size: 0.85rem; color: var(--text-muted);">${budget.fuel.litresNeeded} ${budget.fuel.unit || 'L'} × ₹${budget.fuel.ratePerUnit}/${budget.fuel.unit || 'L'}</div>
        </div>
    ` : '';

    const carbonDetails = budget.carbon ? `
        <div style="margin-top: 1rem; padding: 0.85rem; border-radius: var(--radius); background: rgba(16,185,129,0.05); border: 1px solid rgba(16,185,129,0.15);">
            <div style="font-weight: 600; margin-bottom: 0.35rem;">Carbon footprint</div>
            <div style="font-size: 0.85rem; color: var(--text-muted);">${budget.carbon.kg} kg CO₂ estimated — equivalent to ${budget.carbon.treesNeeded} tree${budget.carbon.treesNeeded > 1 ? 's' : ''} for one year.</div>
        </div>
    ` : '';

    const summaryText = withinBudget
        ? `✅ Within budget! Saving ₹${savings.toLocaleString()}`
        : `⚠️ Over budget by ₹${savings.toLocaleString()}`;

    let html = `
        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 1rem;">
            <h3 style="margin: 0;">Budget Breakdown</h3>
            <span style="font-size: 0.9rem; color: var(--text-muted);">${budget.budgetTier ? budget.budgetTier.toUpperCase() : 'Tier unknown'}</span>
        </div>
        <div style="display: grid; gap: 0.75rem;">
            ${items.map(item => `
                <div class="budget-item" style="display: flex; justify-content: space-between; align-items: center; padding: 0.75rem; border-radius: var(--radius); background: rgba(249,250,251,0.9);">
                    <span style="font-weight: ${item.bold ? '700' : '500'};">${item.label}</span>
                    <span>₹${item.value.toLocaleString()}</span>
                </div>
            `).join('')}
        </div>
    `;

    html += fuelDetails;
    html += carbonDetails;
    html += `
        <div style="margin-top: 1rem; padding: 0.85rem; border-radius: var(--radius); background: ${withinBudget ? 'rgba(16,185,129,0.08)' : 'rgba(245,158,11,0.1)'}; border: 1px solid ${withinBudget ? 'rgba(16,185,129,0.2)' : 'rgba(245,158,11,0.2)'};">
            <strong style="display: block; margin-bottom: 0.35rem;">${withinBudget ? 'Budget status' : 'Budget alert'}</strong>
            <span>${summaryText}</span>
        </div>
    `;

    budgetCard.innerHTML = html;
}

// Global function for deleting reviews (called from HTML)
window.deleteReview = deleteReview;