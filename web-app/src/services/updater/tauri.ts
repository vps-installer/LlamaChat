import { DefaultUpdaterService } from './default'

// Independent builds never consume Jan releases.
export class TauriUpdaterService extends DefaultUpdaterService {}
