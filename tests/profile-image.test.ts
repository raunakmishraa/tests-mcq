import {describe,it,expect} from 'vitest';
import {profileImageUrl,publicIPv4,supportedImagePrefix} from '../lib/profile-image';
describe('profile image validation',()=>{
 it('rejects non-HTTPS, credentials, ports, local hosts and IP literals',()=>{
  for(const url of ['http://example.com/a.png','https://a:b@example.com/a.png','https://example.com:8443/a.png','https://localhost/a.png','https://x.local/a.png','https://127.0.0.1/a.png','https://[::1]/a.png','https://example.com./a.png','data:image/png;base64,x'])expect(()=>profileImageUrl(url)).toThrow();
  expect(profileImageUrl('https://images.example.com/photo.png').hostname).toBe('images.example.com');
 });
 it('denies private and reserved addresses',()=>{
  for(const address of ['127.0.0.1','10.1.2.3','169.254.169.254','192.168.0.1','172.16.0.1','100.64.0.1','192.0.2.1','198.51.100.1','203.0.113.1','224.0.0.1','::1'])expect(publicIPv4(address)).toBe(false);
  expect(publicIPv4('8.8.8.8')).toBe(true);
 });
 it('requires matching magic bytes and rejects SVG/HTML',()=>{
  const png=Buffer.from([137,80,78,71,13,10,26,10]);
  expect(supportedImagePrefix('image/png',png)).toBe(true);
  expect(supportedImagePrefix('image/jpeg',png)).toBe(false);
  expect(supportedImagePrefix('image/svg+xml',Buffer.from('<svg>'))).toBe(false);
  expect(supportedImagePrefix('image/png',Buffer.from('<html>'))).toBe(false);
 });
});
