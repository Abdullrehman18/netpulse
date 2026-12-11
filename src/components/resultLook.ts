import type { RequestResult } from '../lib/mockRequest';
import type { Theme } from '../theme';
import type { IconName } from './ui';

export function resultLook(status: RequestResult['status'], t: Theme): { icon: IconName; color: string; title: string } {
  switch (status) {
    case 'success':
      return { icon: 'checkmark', color: t.green, title: 'Success' };
    case 'failed':
      return { icon: 'close', color: t.red, title: 'Request failed' };
    case 'cancelled':
      return { icon: 'stop', color: t.gray, title: 'Cancelled' };
    case 'offline':
      return { icon: 'cloud-offline', color: t.orange, title: 'No connection' };
  }
}
