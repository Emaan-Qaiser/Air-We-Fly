const mongoose = require('mongoose');

const flightSchema = new mongoose.Schema({
  flightNumber: { type: String, required: true, unique: true },
  airline: { type: String, default: 'Anti-Gravity Airlines' },
  origin: { type: String, required: true, ref: 'Airport' },       // Airport code
  destination: { type: String, required: true, ref: 'Airport' },   // Airport code
  originCoords: { type: [Number], required: true },    // [lng, lat]
  destCoords: { type: [Number], required: true },      // [lng, lat]
  basePrice: { type: Number, required: true },
  currency: { type: String, default: 'USD' },
  aircraft: { type: String, default: 'AG-X1 Cruiser' },
  totalSeats: { type: Number, default: 180 },
  bookedSeats: [{ type: String }],  // Array of seat IDs like "12A", "3F"
  seatLayout: {
    rows: { type: Number, default: 30 },
    columns: { type: [String], default: ['A', 'B', 'C', 'D', 'E', 'F'] },
    firstClassRows: { type: Number, default: 5 },
    businessClassRows: { type: Number, default: 10 }
  },
  departureTime: { type: Date, required: true },
  arrivalTime: { type: Date, required: true },
  duration: { type: Number },  // minutes
  status: { type: String, enum: ['scheduled', 'boarding', 'in-flight', 'landed', 'cancelled'], default: 'scheduled' },
  currentPosition: {
    type: { type: String, enum: ['Point'], default: 'Point' },
    coordinates: { type: [Number], default: [0, 0] }
  },
  progress: { type: Number, default: 0, min: 0, max: 1 }, // 0 to 1
  altitude: { type: Number, default: 0 },
  speed: { type: Number, default: 0 },
  antiGravityFuel: { type: Number, default: 100 }
}, { timestamps: true });

// Virtual: dynamic price based on demand
flightSchema.virtual('dynamicPrice').get(function() {
  const bookingRatio = this.bookedSeats.length / this.totalSeats;
  const demandFactor = 1 + (bookingRatio * 1.5);
  const timeFactor = getTimeFactor(this.departureTime);
  return Math.round(this.basePrice * demandFactor * timeFactor);
});

function getTimeFactor(departureTime) {
  const hoursUntilDeparture = (new Date(departureTime) - new Date()) / (1000 * 60 * 60);
  if (hoursUntilDeparture < 24) return 1.8;
  if (hoursUntilDeparture < 72) return 1.4;
  if (hoursUntilDeparture < 168) return 1.1;
  return 1.0;
}

flightSchema.set('toJSON', { virtuals: true });
flightSchema.set('toObject', { virtuals: true });

module.exports = mongoose.model('Flight', flightSchema);
