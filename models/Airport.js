const mongoose = require('mongoose');

const airportSchema = new mongoose.Schema({
  airportCode: { type: String, required: true, unique: true, uppercase: true },
  name: { type: String, required: true },
  city: { type: String, required: true },
  country: { type: String, required: true },
  region: { type: String, required: true },
  location: {
    type: { type: String, enum: ['Point'], default: 'Point' },
    coordinates: { type: [Number], required: true } // [longitude, latitude]
  },
  timezone: { type: String },
  elevation: { type: Number, default: 0 },
  runways: { type: Number, default: 2 },
  hub: { type: Boolean, default: false }
}, { timestamps: true });

// Create 2dsphere index for geospatial queries
airportSchema.index({ location: '2dsphere' });

module.exports = mongoose.model('Airport', airportSchema);
