import Register from './Register';

/**
 * /join route
 * Entry point when a student scans the physical QR Code standee.
 * Leads directly to the student registration flow without requiring manual URL typing.
 */
export default function Join() {
  return <Register isFromQr={true} />;
}
