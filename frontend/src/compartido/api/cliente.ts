import createClient from 'openapi-fetch';
import type { paths } from './esquema';

export const cliente = createClient<paths>({ baseUrl: '/' });
