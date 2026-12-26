import http from 'k6/http';
import { check, sleep } from 'k6';

export const options = {
  vus: 5,
  duration: '30s',
};

export default function () {
  const res = http.get(`${__ENV.API_URL || 'http://localhost:5001'}/api/health`);
  check(res, { 'health is 200': (r) => r.status === 200 });
  sleep(1);
}
