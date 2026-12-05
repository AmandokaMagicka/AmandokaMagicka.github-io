import { MiniatureImageProcessorService } from './miniature-image-processor.service';

describe('MiniatureImageProcessorService', () => {
  it('shares identical color processing across multiple miniature instances', async () => {
    const service = new MiniatureImageProcessorService();
    const internal = service as unknown as { createColorizedSource: (path: string, source: Record<string, string>, colors: Record<string, string>) => Promise<string> };
    const processing = vi.spyOn(internal, 'createColorizedSource').mockResolvedValue('data:image/png;base64,cached');
    const results = await Promise.all([
      service.colorize('assets/miniatures/body.png', { skin: '#ff0000', hair: '#0000ff' }, { hair: '#eeeeee', skin: '#bbbbbb' }),
      service.colorize('assets/miniatures/body.png', { hair: '#0000ff', skin: '#ff0000' }, { skin: '#bbbbbb', hair: '#eeeeee' }),
    ]);

    expect(results).toEqual(['data:image/png;base64,cached', 'data:image/png;base64,cached']);
    expect(processing).toHaveBeenCalledOnce();
  });

  it('does not enter the image processing cache when no color changes are requested', async () => {
    const service = new MiniatureImageProcessorService();
    const internal = service as unknown as { createColorizedSource: (path: string, source: Record<string, string>, colors: Record<string, string>) => Promise<string> };
    const processing = vi.spyOn(internal, 'createColorizedSource');
    await expect(service.colorize('assets/miniatures/body.png', { skin: '#ff0000' }, {})).resolves.toBe('assets/miniatures/body.png');
    expect(processing).not.toHaveBeenCalled();
  });
});
