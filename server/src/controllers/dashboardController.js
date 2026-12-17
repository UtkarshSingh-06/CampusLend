import * as dashboardService from '../services/dashboardService.js';
import { sendSuccess } from '../utils/apiResponse.js';

export async function analytics(req, res) {
  const data = await dashboardService.getDashboardAnalytics(req.user._id);
  sendSuccess(res, data);
}