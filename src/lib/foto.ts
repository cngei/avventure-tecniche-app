const LATO = 1200;
/**
 * Rimpicciolisce la foto prima di inviarla: quelle dei telefoni superano il limite del server, che
 * la riduce comunque a 600 punti. Se il browser non sa leggerla la lascia com'è e decide il server.
 */
export async function riduci(foto: File): Promise<File> {
  const url = URL.createObjectURL(foto);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const scala = Math.min(1, LATO / Math.max(img.naturalWidth, img.naturalHeight));
    const tela = document.createElement('canvas');
    tela.width = Math.max(1, Math.round(img.naturalWidth * scala));
    tela.height = Math.max(1, Math.round(img.naturalHeight * scala));
    const disegno = tela.getContext('2d');
    if (!disegno) return foto;
    disegno.fillStyle = '#fff';
    disegno.fillRect(0, 0, tela.width, tela.height);
    disegno.drawImage(img, 0, 0, tela.width, tela.height);
    const blob = await new Promise<Blob | null>((ok) => tela.toBlob(ok, 'image/jpeg', 0.85));
    return blob && blob.size < foto.size ? new File([blob], 'foto.jpg', { type: 'image/jpeg' }) : foto;
  } catch {
    return foto;
  } finally {
    URL.revokeObjectURL(url);
  }
}
