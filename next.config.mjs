/** @type {import('next').NextConfig} */
const nextConfig = {
  serverExternalPackages: ['better-sqlite3', 'pdf-parse', 'mammoth'],
  // 允许公网映射穿透
  allowedDevOrigins: [
    '12fb4380.r19.cpolar.top',
  ],
};

export default nextConfig;
