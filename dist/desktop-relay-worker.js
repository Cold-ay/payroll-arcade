// Connect each dashboard to the open Safari relay with its own MessagePort.
// The ports carry ciphertext directly between those two tabs, even after the original opener closes.
const watchers = new Map(),
  hosts = new Map();
function connect(client, host, id) {
  const channel = new MessageChannel();
  host.postMessage({ id }, [channel.port1]);
  client.postMessage({ id }, [channel.port2]);
}
self.onconnect = (event) => {
  const client = event.ports[0];
  client.onmessage = ({ data, ports }) => {
    const id = data?.id;
    if (data?.kind === "leave") {
      watchers.delete(client);
      return;
    }
    if (typeof id !== "string" || !/^[a-f0-9]{16}$/.test(id)) return;
    if (data.kind === "watch") {
      watchers.set(client, id);
      if (hosts.has(id)) connect(client, hosts.get(id), id);
    } else if (data.kind === "host" && ports[0] && watchers.get(client) === id) {
      const host = ports[0];
      hosts.get(id)?.close();
      hosts.set(id, host);
      host.onmessage = ({ data }) => {
        if (data === "closed" && hosts.get(id) === host) hosts.delete(id);
      };
      for (const [peer, watched] of watchers) if (watched === id) connect(peer, host, id);
    }
  };
};
