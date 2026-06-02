/* ============================================================
   ANTI-GRAVITY AIRLINES — Main Application Engine
   Vanilla JS (ES6+) | Leaflet.js | Socket.io
   ============================================================ */

// ─── API Configuration ───────────────────────────────────────
const API_BASE = '';  // Same origin
const API = {
  airports: `${API_BASE}/api/airports`,
  flights: `${API_BASE}/api/flights`,
  bookings: `${API_BASE}/api/bookings`,
  auth: `${API_BASE}/api/auth`,
};

// ─── Global State ────────────────────────────────────────────
const state = {
  map: null,
  airports: [],
  flights: [],
  markers: {},
  arcs: [],
  planeMarkers: [],
  selectedOrigin: null,
  selectedFlight: null,
  selectedSeats: [],
  user: null,
  token: null,
  socket: null,
  trackingInterval: null,
  animationFrame: null,
};

// ─── Initialize Application ─────────────────────────────────
document.addEventListener('DOMContentLoaded', () => {
  loadSession();
  loadTheme();
  initMap();
  initSocket();
  loadAirports();
  initSearch();
  initNavigation();
  startClock();

  // Hide loading screen after a brief delay
  setTimeout(() => {
    const loader = document.getElementById('loading-screen');
    loader.style.opacity = '0';
    setTimeout(() => loader.style.display = 'none', 500);
  }, 1500);
});

// ─── Theme Management ────────────────────────────────────────
function loadTheme() {
  const theme = localStorage.getItem('sr_theme') || 'dark';
  document.documentElement.setAttribute('data-theme', theme);
  updateThemeIcon(theme);
}

function toggleTheme() {
  const current = document.documentElement.getAttribute('data-theme') || 'dark';
  const next = current === 'dark' ? 'light' : 'dark';
  document.documentElement.setAttribute('data-theme', next);
  localStorage.setItem('sr_theme', next);
  updateThemeIcon(next);
}

function updateThemeIcon(theme) {
  const btn = document.getElementById('theme-toggle-btn');
  if (btn) btn.textContent = theme === 'dark' ? '☀' : '🌙';
}

// ─── Navigation Handler ──────────────────────────────────────
function initNavigation() {
  document.querySelectorAll('.navbar-nav a').forEach(link => {
    link.addEventListener('click', (e) => {
      e.preventDefault();
      const page = link.dataset.page;

      // Update active state
      document.querySelectorAll('.navbar-nav a').forEach(l => l.classList.remove('active'));
      link.classList.add('active');

      // Handle page switching
      if (page === 'dashboard') {
        closeBookingsPage();
      } else if (page === 'bookings') {
        openBookingsPage();
      } else if (page === 'tracking') {
        closeBookingsPage();
        showToast('Live tracking is active on the map ✈', 'info');
      }
    });
  });
}

// ─── Session Management ──────────────────────────────────────
function loadSession() {
  const token = localStorage.getItem('ag_token');
  const user = localStorage.getItem('ag_user');
  if (token && user) {
    state.token = token;
    state.user = JSON.parse(user);
    updateAuthUI();
  }
}

function saveSession(token, user) {
  state.token = token;
  state.user = user;
  localStorage.setItem('ag_token', token);
  localStorage.setItem('ag_user', JSON.stringify(user));
  updateAuthUI();
}

function clearSession() {
  state.token = null;
  state.user = null;
  localStorage.removeItem('ag_token');
  localStorage.removeItem('ag_user');
  updateAuthUI();
}

function updateAuthUI() {
  const btn = document.getElementById('auth-btn');
  if (state.user) {
    btn.innerHTML = `✧ ${state.user.firstName}`;
    btn.onclick = () => {
      if (confirm('Sign out of MmHhE Airline?')) {
        clearSession();
        showToast('Signed out successfully', 'info');
      }
    };
  } else {
    btn.innerHTML = '✧ Sign In';
    btn.onclick = toggleAuthModal;
  }
}

// ─── Map Initialization ─────────────────────────────────────
function initMap() {
  state.map = L.map('map', {
    center: [20, 30],
    zoom: 3,
    minZoom: 2,
    maxZoom: 12,
    zoomControl: true,
    attributionControl: false,
    preferCanvas: true,
  });

  // CartoDB Dark Matter tiles — stunning dark aesthetic
  L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png', {
    subdomains: 'abcd',
    maxZoom: 19,
  }).addTo(state.map);

  // Custom attribution
  L.control.attribution({
    prefix: '<span style="color: var(--neon-cyan); font-family: var(--font-mono); font-size: 10px;">MmHhE Airlines</span>'
  }).addTo(state.map);

  // Map click handler for selecting origin
  state.map.on('click', handleMapClick);
}

// ─── Socket.io Initialization ────────────────────────────────
function initSocket() {
  try {
    state.socket = io();

    state.socket.on('connect', () => {
      console.log('⚡ Connected to Anti-Gravity Network');
    });

    state.socket.on('seats-updated', (data) => {
      if (state.selectedFlight && state.selectedFlight._id === data.flightId) {
        state.selectedFlight.bookedSeats = data.bookedSeats;
        if (data.newlyBooked) {
          // Check if this is someone else's booking (not ours)
          const isOtherUser = data.newlyBooked.some(s => !state.selectedSeats.includes(s));
          data.newlyBooked.forEach(seat => {
            const seatEl = document.querySelector(`.seat[data-seat="${seat}"]`);
            if (seatEl && !state.selectedSeats.includes(seat)) {
              seatEl.classList.remove('available');
              seatEl.classList.add('occupied');
              seatEl.style.animation = 'seatSelect 0.3s ease';
            }
          });
          if (isOtherUser && state.selectedSeats.length === 0) {
            showToast('A seat was just booked by another traveler', 'info');
          }
        }
      }
    });
  } catch (e) {
    console.log('Socket.io not available, continuing without real-time');
  }
}

// ─── Load Airports ───────────────────────────────────────────
async function loadAirports() {
  try {
    const res = await fetch(API.airports);
    state.airports = await res.json();
    document.getElementById('airport-count').textContent = state.airports.length;

    state.airports.forEach(airport => {
      addAirportMarker(airport);
    });

    // Load flights count
    const fRes = await fetch(API.flights);
    const flights = await fRes.json();
    state.flights = flights;
    document.getElementById('flight-count').textContent = flights.length;

    // Start plane tracking animation
    startTrackingAnimation();
  } catch (err) {
    console.error('Failed to load airports:', err);
    showToast('Failed to connect to server. Check if MongoDB is running.', 'error');
  }
}

// ─── Airport Markers ─────────────────────────────────────────
function addAirportMarker(airport) {
  const [lng, lat] = airport.location.coordinates;
  const isHub = airport.hub;

  const markerHtml = `
    <div class="airport-marker ${isHub ? 'hub' : ''}">
      <div class="airport-marker-dot"></div>
      <div class="airport-marker-label">${airport.airportCode}</div>
    </div>
  `;

  const icon = L.divIcon({
    html: markerHtml,
    className: 'airport-div-icon',
    iconSize: [isHub ? 18 : 14, isHub ? 18 : 14],
    iconAnchor: [isHub ? 9 : 7, isHub ? 9 : 7],
  });

  const marker = L.marker([lat, lng], { icon }).addTo(state.map);

  // Popup
  marker.bindPopup(`
    <div class="popup-content">
      <h3>${airport.name}</h3>
      <div class="popup-code">${airport.airportCode}</div>
      <div class="popup-info">
        📍 ${airport.city}, ${airport.country}<br>
        🌍 ${airport.region}<br>
        🛬 ${airport.runways} runways • ${airport.elevation}m elevation<br>
        ${isHub ? '⭐ Major Hub' : ''}
      </div>
      <button class="btn btn-primary btn-sm popup-btn" 
              onclick="selectOrigin('${airport.airportCode}')">
        ✦ Select as Origin
      </button>
    </div>
  `, { maxWidth: 280, closeButton: true });

  marker.on('click', () => {
    selectOrigin(airport.airportCode);
  });

  state.markers[airport.airportCode] = marker;
}

// ─── Map Click → Nearest Airport (Geospatial Query) ─────────
async function handleMapClick(e) {
  const { lat, lng } = e.latlng;

  try {
    const res = await fetch(`${API.airports}/nearby?lng=${lng}&lat=${lat}&maxDistance=500000`);
    const nearbyAirports = await res.json();

    if (nearbyAirports.length > 0) {
      selectOrigin(nearbyAirports[0].airportCode);
    }
  } catch (err) {
    // Fallback: find closest airport from loaded data
    let closest = null;
    let minDist = Infinity;
    state.airports.forEach(a => {
      const [aLng, aLat] = a.location.coordinates;
      const dist = Math.sqrt(Math.pow(lat - aLat, 2) + Math.pow(lng - aLng, 2));
      if (dist < minDist && dist < 5) {
        minDist = dist;
        closest = a;
      }
    });
    if (closest) selectOrigin(closest.airportCode);
  }
}

// ─── Select Origin Airport ───────────────────────────────────
async function selectOrigin(code) {
  // Clear previous selection
  clearArcs();

  const airport = state.airports.find(a => a.airportCode === code);
  if (!airport) return;

  state.selectedOrigin = airport;
  state.map.closePopup();

  // Update marker styles
  Object.values(state.markers).forEach(m => {
    const el = m.getElement();
    if (el) el.querySelector('.airport-marker')?.classList.remove('selected');
  });

  const selectedMarkerEl = state.markers[code]?.getElement();
  if (selectedMarkerEl) {
    selectedMarkerEl.querySelector('.airport-marker')?.classList.add('selected');
  }

  // Fly to origin
  const [lng, lat] = airport.location.coordinates;
  state.map.flyTo([lat, lng], 4, { duration: 1.5 });

  // Update search panel
  document.getElementById('origin-info').style.display = 'block';
  document.getElementById('origin-code').textContent = airport.airportCode;
  document.getElementById('origin-name').textContent = `${airport.city}, ${airport.country}`;

  // Fetch routes
  try {
    const res = await fetch(`${API.flights}/routes/${code}`);
    const routes = await res.json();
    
    document.getElementById('routes-count').textContent = routes.length;

    // Draw arcs and show flight list
    routes.forEach((route, idx) => {
      setTimeout(() => drawGreatCircleArc(route), idx * 80);
    });

    showFlightList(routes);
  } catch (err) {
    console.error('Failed to load routes:', err);
  }
}

function clearOrigin() {
  state.selectedOrigin = null;
  clearArcs();
  document.getElementById('origin-info').style.display = 'none';
  document.getElementById('info-panel').style.display = 'none';

  Object.values(state.markers).forEach(m => {
    const el = m.getElement();
    if (el) el.querySelector('.airport-marker')?.classList.remove('selected');
  });

  state.map.flyTo([20, 30], 3, { duration: 1 });
}

// ─── Great-Circle Arc Drawing ────────────────────────────────
function drawGreatCircleArc(route) {
  const [oLng, oLat] = route.originCoords;
  const [dLng, dLat] = route.destCoords;

  // Generate great-circle points
  const points = generateGreatCirclePoints([oLat, oLng], [dLat, dLng], 80);

  // Main arc (neon glow)
  const arc = L.polyline(points, {
    color: '#00f0ff',
    weight: 2,
    opacity: 0.7,
    dashArray: '8 4',
    className: 'flight-arc',
  }).addTo(state.map);

  // Glow effect (wider, more transparent)
  const glow = L.polyline(points, {
    color: '#00f0ff',
    weight: 6,
    opacity: 0.15,
  }).addTo(state.map);

  // Price label at midpoint
  const midIdx = Math.floor(points.length / 2);
  const midPoint = points[midIdx];
  const priceLabel = L.divIcon({
    html: `<div class="price-tag">$${route.dynamicPrice}</div>`,
    className: 'price-label-icon',
    iconSize: [80, 24],
    iconAnchor: [40, 12],
  });
  const priceMark = L.marker(midPoint, { icon: priceLabel, interactive: false }).addTo(state.map);

  // Click on arc to select flight
  arc.on('click', () => openBookingPanel(route));
  arc.on('mouseover', () => {
    arc.setStyle({ opacity: 1, weight: 3 });
    glow.setStyle({ opacity: 0.3 });
  });
  arc.on('mouseout', () => {
    arc.setStyle({ opacity: 0.7, weight: 2 });
    glow.setStyle({ opacity: 0.15 });
  });

  // Highlight destination marker
  const destMarkerEl = state.markers[route.destination]?.getElement();
  if (destMarkerEl) {
    const dot = destMarkerEl.querySelector('.airport-marker-dot');
    if (dot) {
      dot.style.boxShadow = '0 0 20px rgba(0, 240, 255, 0.8)';
    }
    const label = destMarkerEl.querySelector('.airport-marker-label');
    if (label) label.style.opacity = '1';
  }

  state.arcs.push(arc, glow, priceMark);
}

function clearArcs() {
  state.arcs.forEach(item => {
    if (state.map.hasLayer(item)) state.map.removeLayer(item);
  });
  state.arcs = [];

  // Reset destination marker highlights
  Object.values(state.markers).forEach(m => {
    const el = m.getElement();
    if (el) {
      const dot = el.querySelector('.airport-marker-dot');
      if (dot) dot.style.boxShadow = '';
      const label = el.querySelector('.airport-marker-label');
      if (label) label.style.opacity = '';
    }
  });
}

// ─── Great-Circle Math ───────────────────────────────────────
function generateGreatCirclePoints(start, end, numPoints) {
  const toRad = deg => deg * Math.PI / 180;
  const toDeg = rad => rad * 180 / Math.PI;
  
  const lat1 = toRad(start[0]);
  const lng1 = toRad(start[1]);
  const lat2 = toRad(end[0]);
  const lng2 = toRad(end[1]);

  const d = 2 * Math.asin(Math.sqrt(
    Math.pow(Math.sin((lat2 - lat1) / 2), 2) +
    Math.cos(lat1) * Math.cos(lat2) * Math.pow(Math.sin((lng2 - lng1) / 2), 2)
  ));

  const points = [];
  for (let i = 0; i <= numPoints; i++) {
    const f = i / numPoints;
    const A = Math.sin((1 - f) * d) / Math.sin(d);
    const B = Math.sin(f * d) / Math.sin(d);

    const x = A * Math.cos(lat1) * Math.cos(lng1) + B * Math.cos(lat2) * Math.cos(lng2);
    const y = A * Math.cos(lat1) * Math.sin(lng1) + B * Math.cos(lat2) * Math.sin(lng2);
    const z = A * Math.sin(lat1) + B * Math.sin(lat2);

    const lat = toDeg(Math.atan2(z, Math.sqrt(x * x + y * y)));
    const lng = toDeg(Math.atan2(y, x));

    points.push([lat, lng]);
  }

  return points;
}

// ─── Flight List Panel ───────────────────────────────────────
function showFlightList(routes) {
  const panel = document.getElementById('info-panel');
  const list = document.getElementById('flight-list');
  
  panel.style.display = 'block';

  if (routes.length === 0) {
    list.innerHTML = '<p style="font-size: 0.8rem; color: var(--text-muted);">No routes available from this airport.</p>';
    return;
  }

  list.innerHTML = routes.map(route => {
    const depTime = new Date(route.departureTime);
    const timeStr = depTime.toLocaleString('en-US', { 
      month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit'
    });
    const seatsPercent = Math.round(((route.totalSeats - route.availableSeats) / route.totalSeats) * 100);

    return `
      <div class="flight-card" onclick="openBookingPanel(${JSON.stringify(route).replace(/"/g, '&quot;')})" id="flight-card-${route.flightNumber}">
        <div class="flight-route">
          <span class="flight-code">${route.origin}</span>
          <span class="flight-arrow">→</span>
          <span class="flight-code">${route.destination}</span>
          <span class="flight-price">$${route.dynamicPrice}</span>
        </div>
        <div class="flight-meta">
          <span>✈ ${route.flightNumber}</span>
          <span>🕐 ${timeStr}</span>
          <span>💺 ${route.availableSeats} left</span>
        </div>
        <div style="margin-top: 8px; height: 3px; background: rgba(0,240,255,0.1); border-radius: 2px; overflow: hidden;">
          <div style="height: 100%; width: ${seatsPercent}%; background: ${seatsPercent > 80 ? 'var(--neon-pink)' : 'var(--neon-cyan)'}; border-radius: 2px; transition: width 0.5s;"></div>
        </div>
      </div>
    `;
  }).join('');
}

function closeInfoPanel() {
  document.getElementById('info-panel').style.display = 'none';
}

// ─── Booking Panel ───────────────────────────────────────────
async function openBookingPanel(route) {
  state.selectedFlight = null;
  const panel = document.getElementById('booking-panel');
  const content = document.getElementById('booking-content');
  
  panel.classList.add('open');

  // Load full flight data
  try {
    const res = await fetch(`${API.flights}/${route.id}`);
    const flight = await res.json();
    state.selectedFlight = flight;

    // Join Socket.io room for real-time seat updates
    if (state.socket) {
      state.socket.emit('join-flight', flight._id);
    }

    renderSeatSelection(flight, content);
  } catch (err) {
    content.innerHTML = `
      <div style="text-align: center; padding: 40px;">
        <p style="color: var(--neon-pink);">Failed to load flight details</p>
        <p style="font-size: 0.8rem; color: var(--text-secondary); margin-top: 8px;">${err.message}</p>
      </div>
    `;
  }
}

function closeBookingPanel() {
  const panel = document.getElementById('booking-panel');
  panel.classList.remove('open');

  // Hide sticky footer
  const stickyEl = document.getElementById('seat-summary-sticky');
  if (stickyEl) stickyEl.style.display = 'none';

  if (state.selectedFlight && state.socket) {
    state.socket.emit('leave-flight', state.selectedFlight._id);
  }
  state.selectedFlight = null;
  state.selectedSeats = [];
}

// ─── 3D Seat Selection ───────────────────────────────────────
function renderSeatSelection(flight, container) {
  const { seatLayout, bookedSeats, origin, destination, flightNumber, dynamicPrice, aircraft } = flight;
  const depTime = new Date(flight.departureTime);

  state.selectedSeats = [];

  let html = `
    <div style="margin-bottom: 24px;">
      <div style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 16px;">
        <div>
          <span style="font-family: var(--font-display); font-size: 1.3rem; font-weight: 700;">${origin}</span>
          <span style="color: var(--neon-cyan); margin: 0 8px;">→</span>
          <span style="font-family: var(--font-display); font-size: 1.3rem; font-weight: 700;">${destination}</span>
        </div>
        <div class="price-tag">$${dynamicPrice}</div>
      </div>
      <div style="font-size: 0.75rem; color: var(--text-secondary);">
        ✈ ${flightNumber} • ${aircraft} • ${depTime.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}
      </div>
    </div>

    <!-- Seat Legend -->
    <div class="seat-legend">
      <div class="legend-item">
        <div class="legend-swatch" style="background: rgba(0, 180, 255, 0.1); border: 1px solid rgba(0, 180, 255, 0.3);"></div>
        Available
      </div>
      <div class="legend-item">
        <div class="legend-swatch" style="background: rgba(0,255,136,0.9); border: 2px solid #00ff88; box-shadow: 0 0 8px rgba(0,255,136,0.4);"></div>
        Selected
      </div>
      <div class="legend-item">
        <div class="legend-swatch" style="background: rgba(255, 50, 80, 0.2); border: 1px solid rgba(255, 50, 80, 0.4);"></div>
        Occupied
      </div>
      <div class="legend-item">
        <div class="legend-swatch" style="background: rgba(255, 215, 0, 0.2); border: 1px solid rgba(255, 215, 0, 0.35);"></div>
        First
      </div>
      <div class="legend-item">
        <div class="legend-swatch" style="background: rgba(0, 102, 255, 0.2); border: 1px solid rgba(0, 102, 255, 0.35);"></div>
        Business
      </div>
    </div>

    <!-- 3D Fuselage Seat Map -->
    <div class="seat-selection-container">
      <div class="fuselage" id="fuselage">
  `;

  const { rows, columns, firstClassRows, businessClassRows } = seatLayout;

  for (let row = 1; row <= rows; row++) {
    // Section labels
    if (row === 1) html += `<div class="seat-section"><div class="seat-section-label">★ First Class</div>`;
    if (row === firstClassRows + 1) html += `</div><div class="seat-section"><div class="seat-section-label">◆ Business Class</div>`;
    if (row === firstClassRows + businessClassRows + 1) html += `</div><div class="seat-section"><div class="seat-section-label">● Economy Class</div>`;

    html += `<div class="seat-row">`;
    html += `<div class="row-number">${row}</div>`;

    columns.forEach((col, idx) => {
      const seatId = `${row}${col}`;
      const isBooked = bookedSeats.includes(seatId);
      let seatClass = 'available';
      let extraClass = '';

      if (isBooked) seatClass = 'occupied';
      if (row <= firstClassRows) extraClass = 'first-class';
      else if (row <= firstClassRows + businessClassRows) extraClass = 'business-class';

      html += `<div class="seat ${seatClass} ${extraClass}" 
                    data-seat="${seatId}" 
                    data-row="${row}" 
                    data-col="${col}"
                    onclick="toggleSeat('${seatId}', ${isBooked})" 
                    title="Seat ${seatId}${isBooked ? ' (Occupied)' : ' (Available)'}">
                 ${isBooked ? '✕' : seatId}
               </div>`;

      // Aisle after column C (index 2)
      if (idx === 2) html += `<div class="aisle"></div>`;
    });

    html += `</div>`;
  }

  html += `
      </div></div>
    </div>
  `;

  container.innerHTML = html;

  // Render sticky footer with confirm button
  const stickyEl = document.getElementById('seat-summary-sticky');
  stickyEl.style.display = 'block';
  stickyEl.innerHTML = `
    <div style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 10px;">
      <div>
        <div style="font-family: var(--font-display); font-size: 0.7rem; color: var(--text-secondary); margin-bottom: 4px;">SELECTED SEATS</div>
        <div id="selected-seats-display" style="font-family: var(--font-mono); font-size: 0.9rem; color: var(--text-muted);">Tap seats above to select</div>
      </div>
      <div style="text-align: right;">
        <div style="font-size: 0.65rem; color: var(--text-secondary);">TOTAL</div>
        <div id="total-price" style="font-family: var(--font-display); font-size: 1.4rem; font-weight: 700; background: var(--gradient-primary); -webkit-background-clip: text; -webkit-text-fill-color: transparent; background-clip: text;">$0</div>
      </div>
    </div>
    <button class="btn btn-primary" id="confirm-booking-btn" onclick="confirmBooking()" style="width: 100%;" disabled>
      ✦ CONFIRM BOOKING
    </button>
  `;
}

function toggleSeat(seatId, isBooked) {
  if (isBooked) {
    showToast('This seat is already booked', 'error');
    return;
  }

  const seatEl = document.querySelector(`.seat[data-seat="${seatId}"]`);
  const idx = state.selectedSeats.indexOf(seatId);

  if (idx > -1) {
    state.selectedSeats.splice(idx, 1);
    seatEl.classList.remove('selected');
    seatEl.classList.add('available');
  } else {
    if (state.selectedSeats.length >= 6) {
      showToast('Maximum 6 seats per booking', 'error');
      return;
    }
    state.selectedSeats.push(seatId);
    seatEl.classList.remove('available');
    seatEl.classList.add('selected');
  }

  updateSeatSummary();
}

function updateSeatSummary() {
  const display = document.getElementById('selected-seats-display');
  const priceEl = document.getElementById('total-price');
  const btnEl = document.getElementById('confirm-booking-btn');

  if (state.selectedSeats.length === 0) {
    display.textContent = 'No seats selected';
    display.style.color = 'var(--text-muted)';
    priceEl.textContent = '$0';
    btnEl.disabled = true;
  } else {
    display.textContent = state.selectedSeats.join(', ');
    display.style.color = 'var(--neon-green)';
    const price = state.selectedFlight.dynamicPrice * state.selectedSeats.length;
    priceEl.textContent = `$${price.toLocaleString()}`;
    btnEl.disabled = false;
  }
}

// ─── Confirm Booking ─────────────────────────────────────────
async function confirmBooking() {
  if (!state.user) {
    showToast('Please sign in to book a flight', 'error');
    toggleAuthModal();
    return;
  }

  if (state.selectedSeats.length === 0) return;

  const passengers = state.selectedSeats.map(seat => ({
    firstName: state.user.firstName,
    lastName: state.user.lastName,
    seatNumber: seat,
  }));

  try {
    const res = await fetch(API.bookings, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${state.token}`,
      },
      body: JSON.stringify({
        flightId: state.selectedFlight._id,
        passengers,
      }),
    });

    const data = await res.json();

    if (res.ok) {
      showBookingConfirmation(data.booking);
      showToast('Booking confirmed! 🚀', 'success');
    } else {
      showToast(data.error || 'Booking failed', 'error');
      // Refresh seat map
      if (data.bookedSeats) {
        state.selectedFlight.bookedSeats = data.bookedSeats;
        renderSeatSelection(state.selectedFlight, document.getElementById('booking-content'));
      }
    }
  } catch (err) {
    showToast('Network error. Please try again.', 'error');
  }
}

function showBookingConfirmation(booking) {
  const content = document.getElementById('booking-content');
  content.innerHTML = `
    <div class="booking-success">
      <div class="success-icon">🚀</div>
      <h2 style="font-size: 1.1rem; margin-bottom: 8px;">BOOKING CONFIRMED</h2>
      <p style="font-size: 0.8rem; color: var(--text-secondary); margin-bottom: 24px;">
        Your anti-gravity voyage is secured
      </p>
      <div class="booking-ref">${booking.bookingRef}</div>
      
      <div class="stats-grid">
        <div class="stat-item">
          <div class="stat-value">${booking.origin}</div>
          <div class="stat-label">From</div>
        </div>
        <div class="stat-item">
          <div class="stat-value">${booking.destination}</div>
          <div class="stat-label">To</div>
        </div>
        <div class="stat-item">
          <div class="stat-value">${booking.flight}</div>
          <div class="stat-label">Flight</div>
        </div>
        <div class="stat-item">
          <div class="stat-value">$${booking.totalPrice}</div>
          <div class="stat-label">Total</div>
        </div>
      </div>

      <div style="margin-top: 24px; text-align: left; padding: 16px; background: rgba(10,10,20,0.5); border-radius: 12px;">
        <div style="font-family: var(--font-display); font-size: 0.7rem; color: var(--text-secondary); margin-bottom: 8px;">PASSENGER(S)</div>
        ${booking.passengers.map(p => `
          <div style="display: flex; justify-content: space-between; padding: 6px 0; border-bottom: 1px solid var(--glass-border);">
            <span style="font-size: 0.85rem;">${p.firstName} ${p.lastName}</span>
            <span style="font-family: var(--font-mono); color: var(--neon-cyan);">Seat ${p.seatNumber}</span>
          </div>
        `).join('')}
      </div>

      <button class="btn btn-primary btn-lg" style="width: 100%; margin-top: 24px;" onclick="closeBookingPanel()">
        ✦ Return to Map
      </button>
    </div>
  `;
}

// ─── Live Tracking Animation ─────────────────────────────────
function startTrackingAnimation() {
  // Place animated plane icons on in-flight routes
  state.flights.forEach(flight => {
    if (flight.status === 'in-flight' || Math.random() > 0.6) {
      addPlaneAnimation(flight);
    }
  });

  // Animate planes
  animatePlanes();
}

function addPlaneAnimation(flight) {
  if (!flight.originCoords || !flight.destCoords) return;

  const [oLng, oLat] = flight.originCoords;
  const [dLng, dLat] = flight.destCoords;
  const points = generateGreatCirclePoints([oLat, oLng], [dLat, dLng], 200);

  const progress = flight.progress || Math.random();
  const idx = Math.floor(progress * (points.length - 1));

  // Calculate bearing for rotation
  const bearing = calculateBearing(points[Math.max(0, idx - 1)], points[Math.min(points.length - 1, idx + 1)]);

  const planeIcon = L.divIcon({
    html: `<div class="plane-icon" style="transform: rotate(${bearing}deg);">✈</div>`,
    className: 'plane-div-icon',
    iconSize: [20, 20],
    iconAnchor: [10, 10],
  });

  const telemetry = `
    <div class="telemetry-tooltip">
      <div class="tt-header">✈ ${flight.flightNumber}</div>
      <div class="tt-row"><span class="tt-label">Route</span><span class="tt-value">${flight.origin} → ${flight.destination}</span></div>
      <div class="tt-row"><span class="tt-label">Altitude</span><span class="tt-value">${(flight.altitude || 35000 + Math.floor(Math.random() * 5000)).toLocaleString()} ft</span></div>
      <div class="tt-row"><span class="tt-label">Speed</span><span class="tt-value">${flight.speed || 850 + Math.floor(Math.random() * 100)} kts</span></div>
      <div class="tt-row"><span class="tt-label">AG-Fuel</span><span class="tt-value fuel">${flight.antiGravityFuel || Math.floor(60 + Math.random() * 40)}%</span></div>
      <div class="tt-row"><span class="tt-label">Status</span><span class="tt-value" style="color: var(--neon-green);">IN FLIGHT</span></div>
    </div>
  `;

  const marker = L.marker(points[idx], { icon: planeIcon, zIndexOffset: 1000 })
    .bindPopup(telemetry, { className: 'telemetry-popup', maxWidth: 250 })
    .addTo(state.map);

  state.planeMarkers.push({
    marker,
    points,
    currentIdx: idx,
    speed: 0.3 + Math.random() * 0.5,
    flight,
  });
}

function animatePlanes() {
  state.planeMarkers.forEach(pm => {
    pm.currentIdx += pm.speed;
    if (pm.currentIdx >= pm.points.length - 1) {
      pm.currentIdx = 0;
    }

    const idx = Math.floor(pm.currentIdx);
    const point = pm.points[idx];
    const nextPoint = pm.points[Math.min(idx + 1, pm.points.length - 1)];
    const bearing = calculateBearing(point, nextPoint);

    pm.marker.setLatLng(point);

    // Update rotation
    const el = pm.marker.getElement();
    if (el) {
      const icon = el.querySelector('.plane-icon');
      if (icon) icon.style.transform = `rotate(${bearing}deg)`;
    }
  });

  state.animationFrame = requestAnimationFrame(animatePlanes);
}

function calculateBearing(start, end) {
  const toRad = d => d * Math.PI / 180;
  const toDeg = r => r * 180 / Math.PI;

  const dLng = toRad(end[1] - start[1]);
  const lat1 = toRad(start[0]);
  const lat2 = toRad(end[0]);

  const y = Math.sin(dLng) * Math.cos(lat2);
  const x = Math.cos(lat1) * Math.sin(lat2) - Math.sin(lat1) * Math.cos(lat2) * Math.cos(dLng);

  return (toDeg(Math.atan2(y, x)) + 360) % 360;
}

// ─── Search Functionality ────────────────────────────────────
function initSearch() {
  const input = document.getElementById('airport-search');
  const results = document.getElementById('search-results');

  input.addEventListener('input', (e) => {
    const query = e.target.value.toLowerCase().trim();
    if (query.length < 1) {
      results.innerHTML = '';
      return;
    }

    const matches = state.airports.filter(a =>
      a.airportCode.toLowerCase().includes(query) ||
      a.city.toLowerCase().includes(query) ||
      a.country.toLowerCase().includes(query) ||
      a.name.toLowerCase().includes(query)
    ).slice(0, 8);

    results.innerHTML = matches.map(a => `
      <div class="flight-card" style="padding: 10px; margin-bottom: 4px;" onclick="selectOrigin('${a.airportCode}'); document.getElementById('airport-search').value = ''; document.getElementById('search-results').innerHTML = '';">
        <div style="display: flex; align-items: center; gap: 10px;">
          <div style="font-family: var(--font-display); font-size: 1rem; font-weight: 700; color: var(--neon-cyan);">${a.airportCode}</div>
          <div>
            <div style="font-size: 0.8rem;">${a.city}</div>
            <div style="font-size: 0.65rem; color: var(--text-muted);">${a.country}</div>
          </div>
          ${a.hub ? '<span style="font-size: 0.55rem; padding: 2px 6px; background: rgba(255,215,0,0.15); color: var(--neon-gold); border-radius: 4px; margin-left: auto;">HUB</span>' : ''}
        </div>
      </div>
    `).join('');
  });
}

// ─── Authentication ──────────────────────────────────────────
function toggleAuthModal() {
  const modal = document.getElementById('auth-modal');
  modal.classList.toggle('active');
}

function showRegister() {
  document.getElementById('login-form').style.display = 'none';
  document.getElementById('register-form').style.display = 'block';
}

function showLogin() {
  document.getElementById('login-form').style.display = 'block';
  document.getElementById('register-form').style.display = 'none';
}

async function handleLogin() {
  const email = document.getElementById('login-email').value;
  const password = document.getElementById('login-password').value;

  if (!email || !password) {
    showToast('Please fill in all fields', 'error');
    return;
  }

  try {
    const res = await fetch(`${API.auth}/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
    });

    const data = await res.json();

    if (res.ok) {
      saveSession(data.token, data.user);
      toggleAuthModal();
      showToast(`Welcome back, ${data.user.firstName}! 🚀`, 'success');
    } else {
      showToast(data.error || 'Login failed', 'error');
    }
  } catch (err) {
    showToast('Network error. Is the server running?', 'error');
  }
}

async function handleRegister() {
  const firstName = document.getElementById('reg-firstname').value;
  const lastName = document.getElementById('reg-lastname').value;
  const email = document.getElementById('reg-email').value;
  const password = document.getElementById('reg-password').value;

  if (!firstName || !lastName || !email || !password) {
    showToast('Please fill in all fields', 'error');
    return;
  }

  try {
    const res = await fetch(`${API.auth}/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ firstName, lastName, email, password }),
    });

    const data = await res.json();

    if (res.ok) {
      saveSession(data.token, data.user);
      toggleAuthModal();
      showToast(`Welcome aboard, ${data.user.firstName}! 🚀`, 'success');
    } else {
      showToast(data.error || 'Registration failed', 'error');
    }
  } catch (err) {
    showToast('Network error. Is the server running?', 'error');
  }
}

// ─── Toast Notifications ─────────────────────────────────────
function showToast(message, type = 'info') {
  const container = document.getElementById('toast-container');
  const icons = { success: '✓', error: '✕', info: 'ℹ' };

  const toast = document.createElement('div');
  toast.className = `toast ${type}`;
  toast.innerHTML = `
    <span class="toast-icon">${icons[type] || 'ℹ'}</span>
    <span class="toast-message">${message}</span>
  `;

  container.appendChild(toast);

  setTimeout(() => {
    toast.style.opacity = '0';
    toast.style.transform = 'translateX(50px)';
    toast.style.transition = 'all 0.3s ease';
    setTimeout(() => toast.remove(), 300);
  }, 4000);
}

// ─── Clock ───────────────────────────────────────────────────
function startClock() {
  function update() {
    const now = new Date();
    const utc = now.toUTCString().split(' ')[4];
    const el = document.getElementById('clock');
    if (el) el.textContent = utc;
  }
  update();
  setInterval(update, 1000);
}

// ─── My Bookings Page ────────────────────────────────────────
async function openBookingsPage() {
  const overlay = document.getElementById('bookings-overlay');
  const list = document.getElementById('bookings-list');
  
  overlay.classList.add('active');

  if (!state.user) {
    list.innerHTML = `
      <div class="empty-state">
        <div class="empty-icon">🔐</div>
        <h3>Sign In Required</h3>
        <p>Please sign in to view your bookings</p>
        <button class="btn btn-primary" style="margin-top: 16px;" onclick="closeBookingsPage(); toggleAuthModal();">
          ✦ Sign In
        </button>
      </div>
    `;
    return;
  }

  list.innerHTML = `
    <div style="text-align: center; padding: 40px;">
      <div class="spinner" style="margin: 0 auto;"></div>
      <p style="margin-top: 16px; color: var(--text-secondary); font-size: 0.85rem;">Loading bookings...</p>
    </div>
  `;

  try {
    const res = await fetch(API.bookings, {
      headers: { 'Authorization': `Bearer ${state.token}` }
    });
    const bookings = await res.json();

    if (!bookings.length) {
      list.innerHTML = `
        <div class="empty-state">
          <div class="empty-icon">✈️</div>
          <h3>No Bookings Yet</h3>
          <p>Select an airport on the map to book your first anti-gravity flight!</p>
          <button class="btn btn-primary" style="margin-top: 16px;" onclick="closeBookingsPage();">
            ✦ Explore Flights
          </button>
        </div>
      `;
      return;
    }

    list.innerHTML = bookings.map((booking, idx) => {
      const flight = booking.flight;
      const depDate = flight ? new Date(flight.departureTime).toLocaleDateString('en-US', {
        weekday: 'short', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit'
      }) : 'N/A';
      const origin = flight ? flight.origin : '---';
      const dest = flight ? flight.destination : '---';
      const flightNum = flight ? flight.flightNumber : '---';
      const aircraft = flight ? flight.aircraft : '---';

      return `
        <div class="booking-card" style="animation-delay: ${idx * 0.1}s;">
          <div style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 16px;">
            <div class="booking-card-route">
              <span class="route-code">${origin}</span>
              <span class="route-arrow">→</span>
              <span class="route-code">${dest}</span>
            </div>
            <span class="booking-card-status ${booking.status}">${booking.status}</span>
          </div>
          
          <div class="booking-card-details">
            <div class="booking-card-detail">
              <div class="detail-label">Booking Ref</div>
              <div class="detail-value ref">${booking.bookingRef}</div>
            </div>
            <div class="booking-card-detail">
              <div class="detail-label">Flight</div>
              <div class="detail-value">${flightNum}</div>
            </div>
            <div class="booking-card-detail">
              <div class="detail-label">Aircraft</div>
              <div class="detail-value">${aircraft}</div>
            </div>
            <div class="booking-card-detail">
              <div class="detail-label">Departure</div>
              <div class="detail-value">${depDate}</div>
            </div>
            <div class="booking-card-detail">
              <div class="detail-label">Passengers</div>
              <div class="detail-value">${booking.passengers.length}</div>
            </div>
            <div class="booking-card-detail">
              <div class="detail-label">Total Price</div>
              <div class="detail-value ref">$${booking.totalPrice.toLocaleString()}</div>
            </div>
          </div>
          
          <div style="margin-top: 12px; padding-top: 12px; border-top: 1px solid var(--glass-border);">
            <div style="font-size: 0.7rem; color: var(--text-muted); margin-bottom: 6px;">SEATS</div>
            <div style="display: flex; gap: 8px; flex-wrap: wrap;">
              ${booking.passengers.map(p => `
                <span style="padding: 4px 10px; background: rgba(0,240,255,0.1); border: 1px solid rgba(0,240,255,0.2); border-radius: 6px; font-family: var(--font-mono); font-size: 0.8rem; color: var(--neon-cyan);">
                  ${p.seatNumber} <span style="color: var(--text-muted); font-size: 0.65rem;">${p.seatClass || 'economy'}</span>
                </span>
              `).join('')}
            </div>
          </div>

          <div style="display: flex; align-items: center; gap: 10px; margin-top: 12px; padding-top: 12px; border-top: 1px solid var(--glass-border);">
            <button class="btn-delete-booking" onclick="deleteBooking('${booking._id}')" id="delete-booking-${booking._id}">
              ✕ Cancel Booking
            </button>
          </div>
        </div>
      `;
    }).join('');

  } catch (err) {
    list.innerHTML = `
      <div class="empty-state">
        <div class="empty-icon">⚠️</div>
        <h3>Failed to Load Bookings</h3>
        <p>${err.message}</p>
      </div>
    `;
  }
}

function closeBookingsPage() {
  const overlay = document.getElementById('bookings-overlay');
  overlay.classList.remove('active');
  
  // Reset nav active state to Dashboard
  document.querySelectorAll('.navbar-nav a').forEach(l => l.classList.remove('active'));
  document.getElementById('nav-dashboard').classList.add('active');
}

// ─── Delete Booking ──────────────────────────────────────────
async function deleteBooking(bookingId) {
  if (!confirm('Are you sure you want to cancel this booking? Seats will be released.')) return;

  try {
    const res = await fetch(`${API.bookings}/${bookingId}`, {
      method: 'DELETE',
      headers: { 'Authorization': `Bearer ${state.token}` }
    });

    const data = await res.json();

    if (res.ok) {
      showToast('Booking cancelled successfully', 'success');
      // Refresh bookings list
      openBookingsPage();
    } else {
      showToast(data.error || 'Failed to cancel booking', 'error');
    }
  } catch (err) {
    showToast('Network error. Please try again.', 'error');
  }
}

