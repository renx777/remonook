#import <TargetConditionals.h>
#import <WebKit/WebKit.h>
#if TARGET_OS_IPHONE
#import <UIKit/UIKit.h>
typedef UIImage RemoSnapshot;
#else
#import <AppKit/AppKit.h>
typedef NSImage RemoSnapshot;
#endif

void remo_lesson_snapshot(
    void *webview, void *context, void (*completed)(void *, const void *, size_t)
) {
    WKWebView *view = (__bridge WKWebView *)webview;
    CGFloat width = CGRectGetWidth(view.bounds);
    if (!view.window || view.hidden || width <= 0 || CGRectGetHeight(view.bounds) <= 0) {
        completed(context, NULL, 0);
        return;
    }
    WKSnapshotConfiguration *options = [[WKSnapshotConfiguration alloc] init];
    options.snapshotWidth = @(MIN(width, 1600));
    [view takeSnapshotWithConfiguration:options
                      completionHandler:^(RemoSnapshot *image, NSError *error) {
        NSData *data = nil;
        if (image && !error) {
#if TARGET_OS_IPHONE
            data = UIImageJPEGRepresentation(image, 0.88);
#else
            NSData *tiff = image.TIFFRepresentation;
            NSBitmapImageRep *bitmap = tiff ? [NSBitmapImageRep imageRepWithData:tiff] : nil;
            data = [bitmap representationUsingType:NSBitmapImageFileTypeJPEG
                                       properties:@{NSImageCompressionFactor: @0.88}];
#endif
        }
        completed(context, data.bytes, data.length);
    }];
}
