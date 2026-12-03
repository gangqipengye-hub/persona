import { MotionConfig } from 'framer-motion';
import { ConfigProvider } from './ConfigProvider';
import { ImageLibraryProvider } from './ImageLibraryProvider';
import { TransitionProvider } from '../transitions/TransitionProvider';
import AppLayout from '../components/layout/AppLayout';

export default function RootLayout() {
  return (
    // framer-motion defaults reducedMotion to "never" and writes transforms from
    // rAF, so base.css's reduce block cannot reach the index panel, the lightbox
    // or a modal: measured, the panel still slid 571.2px with prefers-reduced-motion
    // on. "user" makes every positional key snap and leaves opacity fades alone.
    <MotionConfig reducedMotion="user">
      <ConfigProvider>
        <ImageLibraryProvider>
          <TransitionProvider>
            <AppLayout />
          </TransitionProvider>
        </ImageLibraryProvider>
      </ConfigProvider>
    </MotionConfig>
  );
}
