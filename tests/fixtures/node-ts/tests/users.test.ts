import { getUser } from '../src/users/service';

export function testGetUser() {
  return getUser('u1').active === true;
}
