import prisma from './client';

const products = [
  {
    name: 'Wireless Headphones',
    description: 'Premium noise-cancelling over-ear headphones with 30hr battery life.',
    priceUsdc: 49.99,
  },
  {
    name: 'Mechanical Keyboard',
    description: 'Compact TKL layout with blue switches and RGB backlighting.',
    priceUsdc: 79.99,
  },
  {
    name: 'USB-C Hub',
    description: '7-in-1 hub with HDMI, USB 3.0, SD card reader, and PD charging.',
    priceUsdc: 29.99,
  },
  {
    name: 'Webcam 1080p',
    description: 'Full HD webcam with built-in microphone and auto light correction.',
    priceUsdc: 39.99,
  },
  {
    name: 'Desk Lamp',
    description: 'LED desk lamp with adjustable brightness, colour temperature, and USB port.',
    priceUsdc: 24.99,
  },
  {
    name: 'Laptop Stand',
    description: 'Aluminium adjustable laptop stand compatible with 11–17 inch laptops.',
    priceUsdc: 34.99,
  },
];

async function main() {
  console.log('Seeding products...');
  // Clear existing products so re-runs are idempotent
  await prisma.product.deleteMany();
  await prisma.product.createMany({ data: products });
  console.log(`Seeded ${products.length} products.`);
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
