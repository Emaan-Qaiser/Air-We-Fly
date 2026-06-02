const mongoose = require('mongoose');

const bookingSchema = new mongoose.Schema({
  bookingRef: { type: String, required: true, unique: true },
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  flight: { type: mongoose.Schema.Types.ObjectId, ref: 'Flight', required: true },
  passengers: [{
    firstName: String,
    lastName: String,
    seatNumber: String,
    seatClass: { type: String, enum: ['first', 'business', 'economy'], default: 'economy' },
    meal: { type: String, default: 'standard' }
  }],
  totalPrice: { type: Number, required: true },
  currency: { type: String, default: 'USD' },
  status: { type: String, enum: ['confirmed', 'pending', 'cancelled', 'checked-in'], default: 'confirmed' },
  paymentStatus: { type: String, enum: ['paid', 'pending', 'refunded'], default: 'paid' },
  addOns: {
    extraBaggage: { type: Boolean, default: false },
    priorityBoarding: { type: Boolean, default: false },
    antiGravitySuite: { type: Boolean, default: false }
  }
}, { timestamps: true });

// Generate unique booking reference
bookingSchema.pre('validate', function() {
  if (!this.bookingRef) {
    this.bookingRef = 'AG-' + Date.now().toString(36).toUpperCase() + 
      Math.random().toString(36).substr(2, 4).toUpperCase();
  }
});

module.exports = mongoose.model('Booking', bookingSchema);
