import http from 'k6/http';
import { check, sleep } from 'k6';

export const options = {
  vus: 5000,
  duration: '30s',
};

export default function () {
  const res = http.get('http://host.docker.internal:3001/products?category=1&limit=5');

  check(res, {
    'status is 200': (r) => r.status === 200,
  });

  sleep(1);
}