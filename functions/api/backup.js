import { handleBackup } from "../../server/backup.mjs";

export const onRequest = ({ request, env }) => handleBackup(request, env.ARCADE_BACKUPS);
