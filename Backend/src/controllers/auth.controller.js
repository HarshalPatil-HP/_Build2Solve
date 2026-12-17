const authService = require('../services/auth.service');
const { ApiResponse, asyncHandler } = require('../utils');

const signup = asyncHandler(async (req, res) => {
  const result = await authService.signup(req.body);
  res.status(201).json(new ApiResponse(201, result, 'Account created'));
});

const login = asyncHandler(async (req, res) => {
  const result = await authService.login(req.body);
  res.status(200).json(new ApiResponse(200, result, 'Login successful'));
});

const createStaff = asyncHandler(async (req, res) => {
  const user = await authService.createStaff(req.body);
  res.status(201).json(new ApiResponse(201, user, 'Staff account created'));
});

const listInspectors = asyncHandler(async (req, res) => {
  res.json(new ApiResponse(200, await authService.listInspectors()));
});

const approveInspector = asyncHandler(async (req, res) => {
  res.json(new ApiResponse(200, await authService.approveInspector(req.params.id)));
});

module.exports = { signup, login, createStaff, listInspectors, approveInspector };
