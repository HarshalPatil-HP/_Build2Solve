// User model — supports 4 roles (user, company, inspector, admin).
// Reasoning: email is indexed for login lookup; role is indexed for authorization middleware;
// companyId links staff users to their parent company record.

const mongoose = require('mongoose');

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },
    email: {
      type: String,
      required: true,
      unique: true,
      index: true,
      lowercase: true,
      trim: true,
    },
    passwordHash: {
      type: String,
      required: true,
    },
    role: {
      type: String,
      enum: ['user', 'company', 'inspector', 'admin'],
      required: true,
      index: true,
    },
    // Existing and admin-provisioned staff are active. Public applications start pending.
    status: { type: String, enum: ['pending', 'active'], default: 'active' },
    companyId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Company',
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

const User = mongoose.model('User', userSchema);

module.exports = User;
