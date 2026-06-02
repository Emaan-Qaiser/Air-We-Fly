const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const http = require('http');
const { Server } = require('socket.io');
const path = require('path');
require('dotenv').config();

const airportRoutes = require('./routes/airports');
const flightRoutes = require('./routes/flights');
const bookingRoutes = require('./routes/bookings');
const authRoutes = require('./routes/auth');

const app = express();
const server = http.createServer(app);
const io = new Server(server, { cors: { origin: '*' } });

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// Make io accessible to routes
app.set('io', io);

// API Routes
app.use('/api/airports', airportRoutes);
app.use('/api/flights', flightRoutes);
app.use('/api/bookings', bookingRoutes);
app.use('/api/auth', authRoutes);

// Socket.io for real-time seat updates
io.on('connection', (socket) => {
  console.log(`⚡ Client connected: ${socket.id}`);

  socket.on('join-flight', (flightId) => {
    socket.join(`flight-${flightId}`);
    console.log(`🛩️  Socket ${socket.id} joined flight-${flightId}`);
  });

  socket.on('leave-flight', (flightId) => {
    socket.leave(`flight-${flightId}`);
  });

  socket.on('disconnect', () => {
    console.log(`🔌 Client disconnected: ${socket.id}`);
  });
});

// MongoDB Connection with Memory Server fallback
const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017/antigravity_airlines';

async function startServer() {
  const PORT = process.env.PORT || 3000;
  
  try {
    // Try connecting to external MongoDB first
    await mongoose.connect(MONGODB_URI, { serverSelectionTimeoutMS: 3000 });
    console.log('✅ Connected to MongoDB');
  } catch (err) {
    console.log('⚠️  External MongoDB not available, starting in-memory MongoDB...');
    
    const { MongoMemoryServer } = require('mongodb-memory-server');
    const mongod = await MongoMemoryServer.create();
    const uri = mongod.getUri();
    await mongoose.connect(uri);
    console.log('✅ Connected to In-Memory MongoDB');
    
    // Auto-seed data for in-memory
    await seedDatabase();
  }
  
  // Check if we need to seed (empty database)
  const Airport = require('./models/Airport');
  const count = await Airport.countDocuments();
  if (count === 0) {
    console.log('📦 Database is empty, seeding...');
    await seedDatabase();
  }
  
  server.on('error', (err) => {
    if (err.code === 'EADDRINUSE') {
      console.log(`⚠️  Port ${PORT} is busy. Killing old process and retrying...`);
      const { execSync } = require('child_process');
      try {
        execSync(`kill -9 $(lsof -t -i:${PORT}) 2>/dev/null`);
      } catch (_) {}
      setTimeout(() => {
        server.listen(PORT, () => {
          console.log(`🚀 Anti-Gravity Server running on http://localhost:${PORT}`);
        });
      }, 1500);
    } else {
      console.error('Server error:', err);
    }
  });

  server.listen(PORT, () => {
    console.log(`🚀 Anti-Gravity Server running on http://localhost:${PORT}`);
  });
}

async function seedDatabase() {
  const Airport = require('./models/Airport');
  const Flight = require('./models/Flight');
  const User = require('./models/User');

  const airports = [
    { airportCode: 'SIN', name: 'Singapore Changi Airport', city: 'Singapore', country: 'Singapore', region: 'Asia', location: { type: 'Point', coordinates: [103.994, 1.350] }, hub: true },
    { airportCode: 'LHR', name: 'London Heathrow Airport', city: 'London', country: 'United Kingdom', region: 'Europe', location: { type: 'Point', coordinates: [-0.461, 51.470] }, hub: true },
    { airportCode: 'HND', name: 'Tokyo Haneda Airport', city: 'Tokyo', country: 'Japan', region: 'Asia', location: { type: 'Point', coordinates: [139.781, 35.553] }, hub: true },
    { airportCode: 'JFK', name: 'John F. Kennedy International', city: 'New York', country: 'United States', region: 'North America', location: { type: 'Point', coordinates: [-73.778, 40.640] }, hub: true },
    { airportCode: 'DXB', name: 'Dubai International Airport', city: 'Dubai', country: 'UAE', region: 'Middle East', location: { type: 'Point', coordinates: [55.364, 25.253] }, hub: true },
    { airportCode: 'CDG', name: 'Charles de Gaulle Airport', city: 'Paris', country: 'France', region: 'Europe', location: { type: 'Point', coordinates: [2.551, 49.010] }, hub: true },
    { airportCode: 'DOH', name: 'Hamad International Airport', city: 'Doha', country: 'Qatar', region: 'Middle East', location: { type: 'Point', coordinates: [51.608, 25.261] }, hub: true },
    { airportCode: 'ICN', name: 'Incheon International Airport', city: 'Seoul', country: 'South Korea', region: 'Asia', location: { type: 'Point', coordinates: [126.451, 37.460] }, hub: true },
    { airportCode: 'SYD', name: 'Sydney Kingsford Smith Airport', city: 'Sydney', country: 'Australia', region: 'Oceania', location: { type: 'Point', coordinates: [151.177, -33.946] }, hub: true },
    { airportCode: 'LAX', name: 'Los Angeles International Airport', city: 'Los Angeles', country: 'United States', region: 'North America', location: { type: 'Point', coordinates: [-118.408, 33.942] }, hub: true },
    { airportCode: 'FRA', name: 'Frankfurt Airport', city: 'Frankfurt', country: 'Germany', region: 'Europe', location: { type: 'Point', coordinates: [8.570, 50.033] }, hub: true },
    { airportCode: 'HKG', name: 'Hong Kong International Airport', city: 'Hong Kong', country: 'China', region: 'Asia', location: { type: 'Point', coordinates: [113.914, 22.309] }, hub: true },
    { airportCode: 'AMS', name: 'Amsterdam Schiphol Airport', city: 'Amsterdam', country: 'Netherlands', region: 'Europe', location: { type: 'Point', coordinates: [4.764, 52.309] }, hub: false },
    { airportCode: 'IST', name: 'Istanbul Airport', city: 'Istanbul', country: 'Turkey', region: 'Europe', location: { type: 'Point', coordinates: [28.742, 41.262] }, hub: true },
    { airportCode: 'BKK', name: 'Suvarnabhumi Airport', city: 'Bangkok', country: 'Thailand', region: 'Asia', location: { type: 'Point', coordinates: [100.747, 13.690] }, hub: false },
    { airportCode: 'DEL', name: 'Indira Gandhi International', city: 'New Delhi', country: 'India', region: 'Asia', location: { type: 'Point', coordinates: [77.103, 28.556] }, hub: false },
    { airportCode: 'GRU', name: 'São Paulo Guarulhos International', city: 'São Paulo', country: 'Brazil', region: 'South America', location: { type: 'Point', coordinates: [-46.473, -23.432] }, hub: false },
    { airportCode: 'JNB', name: 'O.R. Tambo International Airport', city: 'Johannesburg', country: 'South Africa', region: 'Africa', location: { type: 'Point', coordinates: [28.246, -26.134] }, hub: false },
    { airportCode: 'NRT', name: 'Narita International Airport', city: 'Tokyo', country: 'Japan', region: 'Asia', location: { type: 'Point', coordinates: [140.393, 35.773] }, hub: false },
    { airportCode: 'ORD', name: "O'Hare International Airport", city: 'Chicago', country: 'United States', region: 'North America', location: { type: 'Point', coordinates: [-87.904, 41.978] }, hub: false },
    { airportCode: 'PEK', name: 'Beijing Capital International', city: 'Beijing', country: 'China', region: 'Asia', location: { type: 'Point', coordinates: [116.584, 40.080] }, hub: true },
    { airportCode: 'MXP', name: 'Milan Malpensa Airport', city: 'Milan', country: 'Italy', region: 'Europe', location: { type: 'Point', coordinates: [8.723, 45.630] }, hub: false },
    { airportCode: 'KUL', name: 'Kuala Lumpur International', city: 'Kuala Lumpur', country: 'Malaysia', region: 'Asia', location: { type: 'Point', coordinates: [101.710, 2.746] }, hub: false },
    { airportCode: 'MEX', name: 'Benito Juarez International', city: 'Mexico City', country: 'Mexico', region: 'North America', location: { type: 'Point', coordinates: [-99.072, 19.436] }, hub: false },
    { airportCode: 'YYZ', name: 'Toronto Pearson International', city: 'Toronto', country: 'Canada', region: 'North America', location: { type: 'Point', coordinates: [-79.630, 43.677] }, hub: false },
    { airportCode: 'CAI', name: 'Cairo International Airport', city: 'Cairo', country: 'Egypt', region: 'Africa', location: { type: 'Point', coordinates: [31.406, 30.122] }, hub: false },
    { airportCode: 'MUC', name: 'Munich Airport', city: 'Munich', country: 'Germany', region: 'Europe', location: { type: 'Point', coordinates: [11.786, 48.354] }, hub: false },
    { airportCode: 'CPT', name: 'Cape Town International Airport', city: 'Cape Town', country: 'South Africa', region: 'Africa', location: { type: 'Point', coordinates: [18.602, -33.965] }, hub: false },
    { airportCode: 'SFO', name: 'San Francisco International', city: 'San Francisco', country: 'United States', region: 'North America', location: { type: 'Point', coordinates: [-122.375, 37.619] }, hub: false },
    { airportCode: 'MNL', name: 'Ninoy Aquino International', city: 'Manila', country: 'Philippines', region: 'Asia', location: { type: 'Point', coordinates: [121.020, 14.509] }, hub: false },
    { airportCode: 'BCN', name: 'Barcelona El Prat Airport', city: 'Barcelona', country: 'Spain', region: 'Europe', location: { type: 'Point', coordinates: [2.079, 41.297] }, hub: false },
    { airportCode: 'BOM', name: 'Chhatrapati Shivaji International', city: 'Mumbai', country: 'India', region: 'Asia', location: { type: 'Point', coordinates: [72.868, 19.089] }, hub: false },
    { airportCode: 'AKL', name: 'Auckland Airport', city: 'Auckland', country: 'New Zealand', region: 'Oceania', location: { type: 'Point', coordinates: [174.785, -37.008] }, hub: false },
  ];

  const routes = [
    ['SIN','LHR',799],['SIN','HND',499],['SIN','JFK',1199],['SIN','DXB',599],['SIN','SYD',549],
    ['SIN','ICN',449],['SIN','HKG',399],['SIN','BKK',199],['SIN','KUL',149],['SIN','DEL',449],
    ['SIN','PEK',599],['SIN','MNL',299],['LHR','JFK',699],['LHR','CDG',149],['LHR','DXB',549],
    ['LHR','FRA',179],['LHR','IST',349],['LHR','AMS',129],['LHR','LAX',899],['LHR','HND',899],
    ['LHR','JNB',799],['LHR','MUC',199],['LHR','BCN',179],['LHR','MXP',199],['DXB','JFK',999],
    ['DXB','SYD',899],['DXB','HND',749],['DXB','DEL',299],['DXB','CAI',349],['DXB','BOM',249],
    ['DXB','IST',399],['JFK','LAX',349],['JFK','ORD',199],['JFK','CDG',649],['JFK','SFO',379],
    ['JFK','YYZ',179],['JFK','MEX',399],['JFK','GRU',799],['HND','ICN',249],['HND','PEK',399],
    ['HND','SYD',699],['HND','LAX',749],['HND','HKG',399],['HND','BKK',449],['CDG','GRU',899],
    ['FRA','JNB',749],['IST','DEL',499],['SYD','AKL',249],['LAX','SYD',899],['ICN','SFO',699],
    ['DOH','LHR',549],['DOH','SIN',599],['DOH','CDG',549],['PEK','LAX',799],['HKG','SFO',749],['CPT','DXB',649],
  ];

  const airportMap = {};
  airports.forEach(a => { airportMap[a.airportCode] = a; });

  const aircraftTypes = ['AG-X1 Cruiser','AG-X2 Phantom','AG-X3 Nebula','AG-X5 Horizon','AG-X7 Quantum'];
  const cols = ['A','B','C','D','E','F'];
  
  const flights = [];
  let counter = 1;
  routes.forEach(([origin, dest, basePrice]) => {
    const o = airportMap[origin], d = airportMap[dest];
    if (!o || !d) return;
    const dlat = d.location.coordinates[1] - o.location.coordinates[1];
    const dlng = d.location.coordinates[0] - o.location.coordinates[0];
    const dist = Math.sqrt(dlat*dlat + dlng*dlng);
    const duration = Math.max(90, Math.round(dist * 12));
    const dep = new Date(Date.now() + Math.random()*30*24*60*60*1000);
    const arr = new Date(dep.getTime() + duration*60*1000);
    const bookedSeats = [];
    for (let i = 0; i < Math.floor(Math.random()*80); i++) {
      const s = `${Math.floor(Math.random()*30)+1}${cols[Math.floor(Math.random()*6)]}`;
      if (!bookedSeats.includes(s)) bookedSeats.push(s);
    }
    const status = Math.random() > 0.7 ? 'in-flight' : 'scheduled';
    flights.push({
      flightNumber: `AG${String(counter++).padStart(4,'0')}`,
      origin, destination: dest,
      originCoords: o.location.coordinates, destCoords: d.location.coordinates,
      basePrice, totalSeats: 180, bookedSeats,
      seatLayout: { rows:30, columns:cols, firstClassRows:5, businessClassRows:10 },
      departureTime: dep, arrivalTime: arr, duration, status,
      aircraft: aircraftTypes[Math.floor(Math.random()*aircraftTypes.length)],
      progress: status==='in-flight' ? Math.random() : 0,
      altitude: status==='in-flight' ? 35000+Math.floor(Math.random()*10000) : 0,
      speed: status==='in-flight' ? 850+Math.floor(Math.random()*200) : 0,
      antiGravityFuel: status==='in-flight' ? 40+Math.floor(Math.random()*60) : 100,
    });
  });

  await Airport.deleteMany({});
  await Flight.deleteMany({});
  await Airport.insertMany(airports);
  await Flight.insertMany(flights);

  const existingUser = await User.findOne({ email: 'demo@antigravity.air' });
  if (!existingUser) {
    await new User({
      firstName:'Nova', lastName:'Skywalker', email:'demo@antigravity.air',
      password:'antigravity123', tier:'anti-gravity-elite', frequentFlyerPoints:250000
    }).save();
  }
  console.log(`✅ Seeded ${airports.length} airports, ${flights.length} flights, 1 demo user`);
}

startServer().catch(err => {
  console.error('Failed to start server:', err);
});

module.exports = { app, io };

