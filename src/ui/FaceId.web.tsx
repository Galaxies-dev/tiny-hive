/** Web build: no Face ID / Touch ID (guest play only). Same exports as FaceId.tsx. */
export type FaceIdState = {
  ready: boolean;
  supported: boolean;
  enrolled: boolean;
  name: 'Face ID' | 'Touch ID';
  symbol: 'faceid' | 'touchid';
};

const unavailable = async () => {
  throw new Error('Face ID is not available on the web');
};

const STATE = {
  ready: true,
  supported: false,
  enrolled: false,
  name: 'Face ID',
  symbol: 'faceid',
  refresh: async () => undefined,
  enroll: unavailable,
  revoke: unavailable,
  signIn: async () => false,
} as const;

export function useFaceId() {
  return STATE;
}

export function FaceIdButton(_props: { scale: number; onSignedIn?: () => void }) {
  return null;
}
