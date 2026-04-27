import dotenv from 'dotenv';
dotenv.config();

// Sandbox credentials — hardcoded per FAQ guidance (staging environment, no production secrets)
export const config = {
  PORT: parseInt(process.env['PORT'] ?? '3000', 10),
  MURAL_API_KEY: process.env['MURAL_API_KEY'] ?? 'e939fe1ec57d661e9af8e4ff:1dfb2de8d3c43a65108ba8a3335a745e3cae288d544971e6b36689b76be8162931616f72:e53499113235d37c326e015ea6d9f425.239644b8c782e9845935f7d87702c4f484d0fd9f09029cc1cbb1b997277b9ac0',
  MURAL_TRANSFER_API_KEY: process.env['MURAL_TRANSFER_API_KEY'] ?? '34dee55a8c734f8a5cc9ea6e:c957459e733d64a07cab59b1382d512d1245ae454e5c5aa106724c9a49a1778827457407:18a041f937b54e186e07f418984a1237.09782c2fe85829947e8cdeb0062b9089cdf364c41a6e9d5f100b6473a9f082cc',
  MURAL_ACCOUNT_ID: process.env['MURAL_ACCOUNT_ID'] ?? 'e2a59448-b9aa-449c-b055-d6178e0fa0cf',
  MURAL_ORGANIZATION_ID: process.env['MURAL_ORGANIZATION_ID'] ?? '',
  MURAL_BASE_URL: process.env['MURAL_BASE_URL'] ?? 'https://api-staging.muralpay.com/api',
  // Merchant COP bank details — sandbox values matching Mural's validation rules
  MERCHANT_FIAT_RAIL_CODE: process.env['MERCHANT_FIAT_RAIL_CODE'] ?? 'cop',
  MERCHANT_BANK_NAME: process.env['MERCHANT_BANK_NAME'] ?? 'Bancamia S.A.',
  MERCHANT_BANK_ACCOUNT_NUMBER: process.env['MERCHANT_BANK_ACCOUNT_NUMBER'] ?? '1234567890123456',
  MERCHANT_BANK_ACCOUNT_OWNER: process.env['MERCHANT_BANK_ACCOUNT_OWNER'] ?? 'Javier Gomez',
  MERCHANT_ACCOUNT_TYPE: process.env['MERCHANT_ACCOUNT_TYPE'] ?? 'CHECKING',
  MERCHANT_PHONE_NUMBER: process.env['MERCHANT_PHONE_NUMBER'] ?? '+57 601 555 5555',
  MERCHANT_DOCUMENT_NUMBER: process.env['MERCHANT_DOCUMENT_NUMBER'] ?? '1234563',
  MERCHANT_DOCUMENT_TYPE: process.env['MERCHANT_DOCUMENT_TYPE'] ?? 'NATIONAL_ID',
  MERCHANT_FIRST_NAME: process.env['MERCHANT_FIRST_NAME'] ?? 'Javier',
  MERCHANT_LAST_NAME: process.env['MERCHANT_LAST_NAME'] ?? 'Gomez',
  MERCHANT_EMAIL: process.env['MERCHANT_EMAIL'] ?? 'merchant@example.com',
  MERCHANT_DATE_OF_BIRTH: process.env['MERCHANT_DATE_OF_BIRTH'] ?? '1980-02-22',
  MERCHANT_ADDRESS: process.env['MERCHANT_ADDRESS'] ?? 'Cra. 37 #10A 29',
  MERCHANT_CITY: process.env['MERCHANT_CITY'] ?? 'Medellin',
  MERCHANT_STATE: process.env['MERCHANT_STATE'] ?? 'Antioquia',
  MERCHANT_ZIP: process.env['MERCHANT_ZIP'] ?? '050015',
  MERCHANT_COUNTRY: process.env['MERCHANT_COUNTRY'] ?? 'CO',
};
