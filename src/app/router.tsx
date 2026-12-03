import { createBrowserRouter } from 'react-router-dom';
import RootLayout from './RootLayout';
import { routeElement } from './routeChunks';

export const router = createBrowserRouter([
  {
    path: '/',
    element: <RootLayout />,
    children: [
      { index: true, element: routeElement('/') },
      { path: 'characters', element: routeElement('/characters') },
      { path: 'gallery', element: routeElement('/gallery') },
      { path: 'projects', element: routeElement('/projects') },
      { path: 'about', element: routeElement('/about') },
      { path: 'settings', element: routeElement('/settings') },
      { path: '*', element: routeElement('*') },
    ],
  },
]);
