/**
 * Podfile post_install fixes needed to build with recent Xcode (26.4+ / 27):
 *  - fmt 11.0.2's consteval format strings are rejected; disable FMT_USE_CONSTEVAL.
 *  - Pod targets (mostly resource bundles) below iOS 15 are rejected; raise them to
 *    the app's deployment target.
 * These used to be hand edits in ios/, which `expo prebuild --clean` discarded.
 */
const { withPodfile } = require('expo/config-plugins');
const { mergeContents } = require('@expo/config-plugins/build/utils/generateCode');

const POST_INSTALL_FIXES = `    # Xcode 26.4+ rejects fmt 11.0.2's consteval format strings.
    fmt_base = File.join(installer.sandbox.root, 'fmt', 'include', 'fmt', 'base.h')
    if File.exist?(fmt_base)
      content = File.read(fmt_base)
      patched = content.gsub(
        /^(#elif defined\\(__cpp_consteval\\)\\n#  define FMT_USE_CONSTEVAL) 1/,
        "\\\\1 0"
      )
      if patched != content
        File.chmod(0644, fmt_base)
        File.write(fmt_base, patched)
      end
    end

    # Xcode 27 only supports deployment targets from iOS 15.
    min_ios = podfile_properties['ios.deploymentTarget'] || '15.1'
    installer.pods_project.targets.each do |target|
      target.build_configurations.each do |build_config|
        current = build_config.build_settings['IPHONEOS_DEPLOYMENT_TARGET']
        if current && Gem::Version.new(current) < Gem::Version.new(min_ios)
          build_config.build_settings['IPHONEOS_DEPLOYMENT_TARGET'] = min_ios
        end
      end
    end`;

/** @type {import('expo/config-plugins').ConfigPlugin} */
function withIosXcodeCompat(config) {
  return withPodfile(config, (cfg) => {
    const result = mergeContents({
      tag: 'bobble-xcode-compat',
      src: cfg.modResults.contents,
      newSrc: POST_INSTALL_FIXES,
      // Insert after the closing `)` of react_native_post_install(...).
      // mergeContents throws if the anchor is not found.
      anchor: /:ccache_enabled => ccache_enabled\?\(podfile_properties\),/,
      offset: 2,
      comment: '#',
    });
    cfg.modResults.contents = result.contents;
    return cfg;
  });
}

module.exports = withIosXcodeCompat;
