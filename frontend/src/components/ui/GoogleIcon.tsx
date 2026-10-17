const GOOGLE_G_URL = 'https://www.gstatic.com/images/branding/product/1x/googleg_48dp.png';

export function GoogleIcon({ size = 14 }: { size?: number }) {
  return <img src={GOOGLE_G_URL} width={size} height={size} alt="" aria-hidden="true" />;
}
