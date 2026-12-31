// Prefer the usual known address. On collision, let the OS allocate a free
// port; the LAN runtime builds QR and host validation from the actual port.
async function startWithAvailablePort(startServer, options, preferred=8787){
  try { return await startServer({...options,port:preferred}); }
  catch(error) {
    if(error?.code!=='EADDRINUSE') throw error;
    return startServer({...options,port:0});
  }
}
module.exports={startWithAvailablePort};
