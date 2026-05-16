import http from 'k6/http';
import { check, sleep } from 'k6';

export const options = {
  vus: 1000,
  duration: '30s',
};

export default function () {
const payload = JSON.stringify({
  userId: 1,
  productId: 1,
  qty: 1,
});

  const params = {
    headers: {
      'Content-Type': 'application/json',
    },
  };

  const res = http.post(
    'http://host.docker.internal:3001/checkout',
    payload,
    params
  );

  check(res, {
    'status is 200': (r) => r.status === 200,
  });

  sleep(1);
}