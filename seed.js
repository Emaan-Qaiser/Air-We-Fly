const mongoose = require('mongoose');
require('dotenv').config();
const Airport = require('./models/Airport');
const Flight = require('./models/Flight');
const User = require('./models/User');

const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017/antigravity_airlines';

const airports = [
  { airportCode: 'SIN', name: 'Singapore Changi Airport', city: 'Singapore', country: 'Singapore', region: 'Asia', location: { type: 'Point', coordinates: [103.994, 1.350] }, hub: true, timezone: 'Asia/Singapore', elevation: 7, runways: 4 },
  { airportCode: 'LHR', name: 'London Heathrow Airport', city: 'London', country: 'United Kingdom', region: 'Europe', location: { type: 'Point', coordinates: [-0.461, 51.470] }, hub: true, timezone: 'Europe/London', elevation: 25, runways: 2 },
  { airportCode: 'HND', name: 'Tokyo Haneda Airport', city: 'Tokyo', country: 'Japan', region: 'Asia', location: { type: 'Point', coordinates: [139.781, 35.553] }, hub: true, timezone: 'Asia/Tokyo', elevation: 6, runways: 4 },
  { airportCode: 'JFK', name: 'John F. Kennedy International', city: 'New York', country: 'United States', region: 'North America', location: { type: 'Point', coordinates: [-73.778, 40.640] }, hub: true, timezone: 'America/New_York', elevation: 4, runways: 4 },
  { airportCode: 'DXB', name: 'Dubai International Airport', city: 'Dubai', country: 'UAE', region: 'Middle East', location: { type: 'Point', coordinates: [55.364, 25.253] }, hub: true, timezone: 'Asia/Dubai', elevation: 19, runways: 2 },
  { airportCode: 'CDG', name: 'Charles de Gaulle Airport', city: 'Paris', country: 'France', region: 'Europe', location: { type: 'Point', coordinates: [2.551, 49.010] }, hub: true, timezone: 'Europe/Paris', elevation: 119, runways: 4 },
  { airportCode: 'DOH', name: 'Hamad International Airport', city: 'Doha', country: 'Qatar', region: 'Middle East', location: { type: 'Point', coordinates: [51.608, 25.261] }, hub: true, timezone: 'Asia/Qatar', elevation: 4, runways: 2 },
  { airportCode: 'ICN', name: 'Incheon International Airport', city: 'Seoul', country: 'South Korea', region: 'Asia', location: { type: 'Point', coordinates: [126.451, 37.460] }, hub: true, timezone: 'Asia/Seoul', elevation: 7, runways: 4 },
  { airportCode: 'SYD', name: 'Sydney Kingsford Smith Airport', city: 'Sydney', country: 'Australia', region: 'Oceania', location: { type: 'Point', coordinates: [151.177, -33.946] }, hub: true, timezone: 'Australia/Sydney', elevation: 6, runways: 3 },
  { airportCode: 'LAX', name: 'Los Angeles International Airport', city: 'Los Angeles', country: 'United States', region: 'North America', location: { type: 'Point', coordinates: [-118.408, 33.942] }, hub: true, timezone: 'America/Los_Angeles', elevation: 38, runways: 4 },
  { airportCode: 'FRA', name: 'Frankfurt Airport', city: 'Frankfurt', country: 'Germany', region: 'Europe', location: { type: 'Point', coordinates: [8.570, 50.033] }, hub: true, timezone: 'Europe/Berlin', elevation: 111, runways: 4 },
  { airportCode: 'HKG', name: 'Hong Kong International Airport', city: 'Hong Kong', country: 'China', region: 'Asia', location: { type: 'Point', coordinates: [113.914, 22.309] }, hub: true, timezone: 'Asia/Hong_Kong', elevation: 9, runways: 2 },
  { airportCode: 'AMS', name: 'Amsterdam Schiphol Airport', city: 'Amsterdam', country: 'Netherlands', region: 'Europe', location: { type: 'Point', coordinates: [4.764, 52.309] }, hub: false, timezone: 'Europe/Amsterdam', elevation: -3, runways: 6 },
  { airportCode: 'IST', name: 'Istanbul Airport', city: 'Istanbul', country: 'Turkey', region: 'Europe', location: { type: 'Point', coordinates: [28.742, 41.262] }, hub: true, timezone: 'Europe/Istanbul', elevation: 99, runways: 5 },
  { airportCode: 'BKK', name: 'Suvarnabhumi Airport', city: 'Bangkok', country: 'Thailand', region: 'Asia', location: { type: 'Point', coordinates: [100.747, 13.690] }, hub: false, timezone: 'Asia/Bangkok', elevation: 1, runways: 2 },
  { airportCode: 'DEL', name: 'Indira Gandhi International', city: 'New Delhi', country: 'India', region: 'Asia', location: { type: 'Point', coordinates: [77.103, 28.556] }, hub: false, timezone: 'Asia/Kolkata', elevation: 237, runways: 3 },
  { airportCode: 'GRU', name: 'São Paulo–Guarulhos International', city: 'São Paulo', country: 'Brazil', region: 'South America', location: { type: 'Point', coordinates: [-46.473, -23.432] }, hub: false, timezone: 'America/Sao_Paulo', elevation: 750, runways: 2 },
  { airportCode: 'JNB', name: 'O.R. Tambo International Airport', city: 'Johannesburg', country: 'South Africa', region: 'Africa', location: { type: 'Point', coordinates: [28.246, -26.134] }, hub: false, timezone: 'Africa/Johannesburg', elevation: 1694, runways: 2 },
  { airportCode: 'NRT', name: 'Narita International Airport', city: 'Tokyo', country: 'Japan', region: 'Asia', location: { type: 'Point', coordinates: [140.393, 35.773] }, hub: false, timezone: 'Asia/Tokyo', elevation: 44, runways: 2 },
  { airportCode: 'ORD', name: "O'Hare International Airport", city: 'Chicago', country: 'United States', region: 'North America', location: { type: 'Point', coordinates: [-87.904, 41.978] }, hub: false, timezone: 'America/Chicago', elevation: 204, runways: 8 },
  { airportCode: 'PEK', name: 'Beijing Capital International', city: 'Beijing', country: 'China', region: 'Asia', location: { type: 'Point', coordinates: [116.584, 40.080] }, hub: true, timezone: 'Asia/Shanghai', elevation: 35, runways: 3 },
  { airportCode: 'MXP', name: 'Milan Malpensa Airport', city: 'Milan', country: 'Italy', region: 'Europe', location: { type: 'Point', coordinates: [8.723, 45.630] }, hub: false, timezone: 'Europe/Rome', elevation: 234, runways: 2 },
  { airportCode: 'KUL', name: 'Kuala Lumpur International', city: 'Kuala Lumpur', country: 'Malaysia', region: 'Asia', location: { type: 'Point', coordinates: [101.710, 2.746] }, hub: false, timezone: 'Asia/Kuala_Lumpur', elevation: 21, runways: 2 },
  { airportCode: 'MEX', name: 'Benito Juárez International', city: 'Mexico City', country: 'Mexico', region: 'North America', location: { type: 'Point', coordinates: [-99.072, 19.436] }, hub: false, timezone: 'America/Mexico_City', elevation: 2230, runways: 2 },
  { airportCode: 'YYZ', name: 'Toronto Pearson International', city: 'Toronto', country: 'Canada', region: 'North America', location: { type: 'Point', coordinates: [-79.630, 43.677] }, hub: false, timezone: 'America/Toronto', elevation: 173, runways: 5 },
  { airportCode: 'CAI', name: 'Cairo International Airport', city: 'Cairo', country: 'Egypt', region: 'Africa', location: { type: 'Point', coordinates: [31.406, 30.122] }, hub: false, timezone: 'Africa/Cairo', elevation: 116, runways: 3 },
  { airportCode: 'MUC', name: 'Munich Airport', city: 'Munich', country: 'Germany', region: 'Europe', location: { type: 'Point', coordinates: [11.786, 48.354] }, hub: false, timezone: 'Europe/Berlin', elevation: 453, runways: 2 },
  { airportCode: 'CPT', name: 'Cape Town International Airport', city: 'Cape Town', country: 'South Africa', region: 'Africa', location: { type: 'Point', coordinates: [18.602, -33.965] }, hub: false, timezone: 'Africa/Johannesburg', elevation: 46, runways: 2 },
  { airportCode: 'SFO', name: 'San Francisco International', city: 'San Francisco', country: 'United States', region: 'North America', location: { type: 'Point', coordinates: [-122.375, 37.619] }, hub: false, timezone: 'America/Los_Angeles', elevation: 4, runways: 4 },
  { airportCode: 'MNL', name: 'Ninoy Aquino International', city: 'Manila', country: 'Philippines', region: 'Asia', location: { type: 'Point', coordinates: [121.020, 14.509] }, hub: false, timezone: 'Asia/Manila', elevation: 23, runways: 2 },
  { airportCode: 'BCN', name: 'Barcelona–El Prat Airport', city: 'Barcelona', country: 'Spain', region: 'Europe', location: { type: 'Point', coordinates: [2.079, 41.297] }, hub: false, timezone: 'Europe/Madrid', elevation: 4, runways: 3 },
  { airportCode: 'BOM', name: 'Chhatrapati Shivaji International', city: 'Mumbai', country: 'India', region: 'Asia', location: { type: 'Point', coordinates: [72.868, 19.089] }, hub: false, timezone: 'Asia/Kolkata', elevation: 11, runways: 2 },
  { airportCode: 'AKL', name: 'Auckland Airport', city: 'Auckland', country: 'New Zealand', region: 'Oceania', location: { type: 'Point', coordinates: [174.785, -37.008] }, hub: false, timezone: 'Pacific/Auckland', elevation: 7, runways: 2 },
];

// Generate flights with realistic data
function generateFlights(airports) {
  const routes = [
    // Singapore Hub routes
    ['SIN', 'LHR', 799], ['SIN', 'HND', 499], ['SIN', 'JFK', 1199],
    ['SIN', 'DXB', 599], ['SIN', 'SYD', 549], ['SIN', 'ICN', 449],
    ['SIN', 'HKG', 399], ['SIN', 'BKK', 199], ['SIN', 'KUL', 149],
    ['SIN', 'DEL', 449], ['SIN', 'PEK', 599], ['SIN', 'MNL', 299],
    // London Hub routes
    ['LHR', 'JFK', 699], ['LHR', 'CDG', 149], ['LHR', 'DXB', 549],
    ['LHR', 'FRA', 179], ['LHR', 'IST', 349], ['LHR', 'AMS', 129],
    ['LHR', 'LAX', 899], ['LHR', 'HND', 899], ['LHR', 'JNB', 799],
    ['LHR', 'MUC', 199], ['LHR', 'BCN', 179], ['LHR', 'MXP', 199],
    // Dubai Hub routes
    ['DXB', 'JFK', 999], ['DXB', 'SYD', 899], ['DXB', 'HND', 749],
    ['DXB', 'DEL', 299], ['DXB', 'CAI', 349], ['DXB', 'BOM', 249],
    ['DXB', 'IST', 399],
    // New York Hub routes
    ['JFK', 'LAX', 349], ['JFK', 'ORD', 199], ['JFK', 'CDG', 649],
    ['JFK', 'SFO', 379], ['JFK', 'YYZ', 179], ['JFK', 'MEX', 399],
    ['JFK', 'GRU', 799],
    // Tokyo Hub routes
    ['HND', 'ICN', 249], ['HND', 'PEK', 399], ['HND', 'SYD', 699],
    ['HND', 'LAX', 749], ['HND', 'HKG', 399], ['HND', 'BKK', 449],
    // Other cross-continental routes
    ['CDG', 'GRU', 899], ['FRA', 'JNB', 749], ['IST', 'DEL', 499],
    ['SYD', 'AKL', 249], ['LAX', 'SYD', 899], ['ICN', 'SFO', 699],
    ['DOH', 'LHR', 549], ['DOH', 'SIN', 599], ['DOH', 'CDG', 549],
    ['PEK', 'LAX', 799], ['HKG', 'SFO', 749], ['CPT', 'DXB', 649],
  ];

  const airportMap = {};
  airports.forEach(a => { airportMap[a.airportCode] = a; });

  const aircraftTypes = [
    'AG-X1 Cruiser', 'AG-X2 Phantom', 'AG-X3 Nebula', 
    'AG-X5 Horizon', 'AG-X7 Quantum'
  ];

  const flights = [];
  let counter = 1;

  routes.forEach(([origin, dest, basePrice]) => {
    const originAirport = airportMap[origin];
    const destAirport = airportMap[dest];
    if (!originAirport || !destAirport) return;

    // Calculate approximate duration from coordinates
    const dlat = destAirport.location.coordinates[1] - originAirport.location.coordinates[1];
    const dlng = destAirport.location.coordinates[0] - originAirport.location.coordinates[0];
    const dist = Math.sqrt(dlat * dlat + dlng * dlng);
    const duration = Math.max(90, Math.round(dist * 12));

    // Generate departure time (random time in next 30 days)
    const departureOffset = Math.random() * 30 * 24 * 60 * 60 * 1000;
    const departureTime = new Date(Date.now() + departureOffset);
    const arrivalTime = new Date(departureTime.getTime() + duration * 60 * 1000);

    const totalSeats = 180;
    const bookedCount = Math.floor(Math.random() * 100);
    const bookedSeats = [];
    const cols = ['A', 'B', 'C', 'D', 'E', 'F'];
    for (let i = 0; i < bookedCount; i++) {
      const row = Math.floor(Math.random() * 30) + 1;
      const col = cols[Math.floor(Math.random() * 6)];
      const seat = `${row}${col}`;
      if (!bookedSeats.includes(seat)) bookedSeats.push(seat);
    }

    // Random progress for simulation (some flights "in progress")
    const status = Math.random() > 0.7 ? 'in-flight' : 'scheduled';
    const progress = status === 'in-flight' ? Math.random() : 0;

    flights.push({
      flightNumber: `AG${String(counter).padStart(4, '0')}`,
      airline: 'Anti-Gravity Airlines',
      origin,
      destination: dest,
      originCoords: originAirport.location.coordinates,
      destCoords: destAirport.location.coordinates,
      basePrice,
      totalSeats,
      bookedSeats,
      seatLayout: {
        rows: 30,
        columns: cols,
        firstClassRows: 5,
        businessClassRows: 10
      },
      departureTime,
      arrivalTime,
      duration,
      status,
      aircraft: aircraftTypes[Math.floor(Math.random() * aircraftTypes.length)],
      progress,
      altitude: status === 'in-flight' ? 35000 + Math.floor(Math.random() * 10000) : 0,
      speed: status === 'in-flight' ? 850 + Math.floor(Math.random() * 200) : 0,
      antiGravityFuel: status === 'in-flight' ? 40 + Math.floor(Math.random() * 60) : 100
    });

    counter++;
  });

  return flights;
}

async function seed() {
  try {
    await mongoose.connect(MONGODB_URI);
    console.log('✅ Connected to MongoDB for seeding');

    // Clear existing data
    await Airport.deleteMany({});
    await Flight.deleteMany({});
    console.log('🗑️  Cleared existing data');

    // Insert airports
    await Airport.insertMany(airports);
    console.log(`✈️  Inserted ${airports.length} airports`);

    // Generate and insert flights
    const flights = generateFlights(airports);
    await Flight.insertMany(flights);
    console.log(`🛩️  Inserted ${flights.length} flights`);

    // Create a demo user
    const existingUser = await User.findOne({ email: 'demo@antigravity.air' });
    if (!existingUser) {
      const demoUser = new User({
        firstName: 'Nova',
        lastName: 'Skywalker',
        email: 'demo@antigravity.air',
        password: 'antigravity123',
        passportNumber: 'AG-ELITE-001',
        nationality: 'Galactic',
        tier: 'anti-gravity-elite',
        frequentFlyerPoints: 250000
      });
      await demoUser.save();
      console.log('👤 Created demo user: demo@antigravity.air / antigravity123');
    }

    console.log('\n🚀 Seeding complete! Anti-Gravity Airlines is ready for departure.');
    process.exit(0);
  } catch (err) {
    console.error('❌ Seeding error:', err);
    process.exit(1);
  }
}

seed();
