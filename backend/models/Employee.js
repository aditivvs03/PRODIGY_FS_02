const mongoose = require('mongoose');

const employeeSchema = new mongoose.Schema({
  employeeId: { type: String, unique: true },
  firstName: { type: String, required: true, trim: true },
  lastName:  { type: String, required: true, trim: true },
  email:     { type: String, required: true, unique: true, lowercase: true },
  phone:     { type: String, required: true },
  department: { type: String, required: true, enum: ['Engineering', 'Marketing', 'Sales', 'HR', 'Finance', 'Operations', 'Design', 'Legal'] },
  position:  { type: String, required: true },
  salary:    { type: Number, required: true, min: 0 },
  joinDate:  { type: Date, required: true },
  status:    { type: String, enum: ['Active', 'Inactive', 'On Leave'], default: 'Active' },
  address:   { type: String, default: '' },
}, { timestamps: true });

// Auto-generate employee ID
employeeSchema.pre('save', async function (next) {
  if (this.employeeId) return next();
  const count = await mongoose.model('Employee').countDocuments();
  this.employeeId = `EMP${String(count + 1).padStart(4, '0')}`;
  next();
});

module.exports = mongoose.model('Employee', employeeSchema);
