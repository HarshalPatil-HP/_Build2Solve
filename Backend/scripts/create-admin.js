// PowerShell, from Backend. Set MONGODB_URI in the shell for confirmed runs.
// $env:ADMIN_EMAIL = Read-Host 'Admin email'
// $env:ADMIN_NAME = Read-Host 'Admin name'
// $env:ADMIN_PASSWORD = Read-Host 'Admin password' -MaskInput
// node scripts/create-admin.js
// node scripts/create-admin.js --confirm
// Remove-Item Env:ADMIN_PASSWORD

async function main() {
  const args = process.argv.slice(2);
  if (args.length > 1 || (args.length === 1 && args[0] !== '--confirm')) {
    throw new Error('Usage: node scripts/create-admin.js [--confirm]');
  }

  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const name = process.env.ADMIN_NAME?.trim();
  const password = process.env.ADMIN_PASSWORD;
  if (!email || !name || !password || password.length < 8) {
    throw new Error('Set ADMIN_EMAIL and ADMIN_NAME, and set ADMIN_PASSWORD to at least 8 characters.');
  }
  if (args.length === 0) {
    console.log('Dry run: admin inputs validated. Use --confirm to create the account.');
    return;
  }

  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error('Set MONGODB_URI before confirming.');
  const mongoose = require('mongoose');
  try {
    const { createStaff } = require('../src/services/auth.service');
    await mongoose.connect(uri, { dbName: 'lm_compliance' });
    const User = require('../src/models/user.model');
    await User.init();
    await createStaff({ email, name, password, role: 'admin' });
    console.log('Admin account created.');
  } catch (error) {
    if (error.code === 'EMAIL_EXISTS' || error.code === 11000) {
      throw new Error('An account with that email already exists.');
    }
    throw new Error('Admin creation failed. Check database connectivity and permissions.');
  } finally {
    await mongoose.disconnect().catch(() => {
      console.error('Could not close the database connection cleanly.');
      process.exitCode = 1;
    });
  }
}

main().catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});
