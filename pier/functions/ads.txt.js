import { sellerFile } from "../../server/pier-publisher.mjs";
export const onRequestGet = ({ request }) => sellerFile(request);
