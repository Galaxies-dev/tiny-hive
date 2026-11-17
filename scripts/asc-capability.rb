#!/usr/bin/env ruby
# Makes sure a bundle ID exists in the Apple Developer portal and has a
# capability turned on (default: Sign in with Apple). Touches identifiers only,
# never App Store Connect app records.
#
#   ruby scripts/asc-capability.rb BUNDLE_ID [CAPABILITY_TYPE] [APP_NAME]
#
# Reads ASC_API_KEY_ID, ASC_API_ISSUER_ID and ASC_KEY_PATH from the environment.
# Uses only the Ruby standard library. Prints no credentials.

require "base64"
require "json"
require "net/http"
require "openssl"
require "uri"

bundle_id, capability, app_name = ARGV
abort "usage: asc-capability.rb BUNDLE_ID [CAPABILITY_TYPE] [APP_NAME]" unless bundle_id
capability ||= "APPLE_ID_AUTH"

def jwt
  header = { alg: "ES256", kid: ENV.fetch("ASC_API_KEY_ID"), typ: "JWT" }
  now = Time.now.to_i
  payload = { iss: ENV.fetch("ASC_API_ISSUER_ID"), iat: now, exp: now + 600, aud: "appstoreconnect-v1" }
  enc = ->(h) { Base64.urlsafe_encode64(h.to_json, padding: false) }
  input = "#{enc.(header)}.#{enc.(payload)}"
  key = OpenSSL::PKey::EC.new(File.read(ENV.fetch("ASC_KEY_PATH")))
  der = OpenSSL::ASN1.decode(key.sign(OpenSSL::Digest::SHA256.new, input))
  raw = der.value.map { |i| i.value.to_s(2).rjust(32, "\x00") }.join
  "#{input}.#{Base64.urlsafe_encode64(raw, padding: false)}"
end

def api(method, path, body = nil)
  uri = URI("https://api.appstoreconnect.apple.com/v1/#{path}")
  req = { get: Net::HTTP::Get, post: Net::HTTP::Post }.fetch(method).new(uri)
  req["Authorization"] = "Bearer #{jwt}"
  req["Content-Type"] = "application/json"
  req.body = body.to_json if body
  res = Net::HTTP.start(uri.host, uri.port, use_ssl: true) { |http| http.request(req) }
  abort "API #{method.upcase} #{path.split('?').first} failed (#{res.code}): #{res.body}" unless res.is_a?(Net::HTTPSuccess)
  res.body.to_s.empty? ? {} : JSON.parse(res.body)
end

bundle = api(:get, "bundleIds?#{URI.encode_www_form('filter[identifier]' => bundle_id)}")["data"]
         .find { |b| b["attributes"]["identifier"] == bundle_id }
if bundle
  puts "Bundle ID #{bundle_id} already registered."
else
  puts "Registering bundle ID #{bundle_id}..."
  bundle = api(:post, "bundleIds", {
    data: { type: "bundleIds", attributes: { identifier: bundle_id, name: app_name || bundle_id, platform: "IOS" } }
  })["data"]
end

caps = api(:get, "bundleIds/#{bundle['id']}/bundleIdCapabilities")["data"]
if caps.any? { |c| c["attributes"]["capabilityType"] == capability }
  puts "#{capability} already on."
else
  puts "Turning on #{capability}..."
  attributes = { capabilityType: capability }
  # Sign in with Apple needs a configuration: this app is its own primary App ID.
  if capability == "APPLE_ID_AUTH"
    attributes[:settings] = [{ key: "APPLE_ID_AUTH_APP_CONSENT", options: [{ key: "PRIMARY_APP_CONSENT" }] }]
  end
  api(:post, "bundleIdCapabilities", {
    data: {
      type: "bundleIdCapabilities",
      attributes: attributes,
      relationships: { bundleId: { data: { type: "bundleIds", id: bundle["id"] } } }
    }
  })
end
puts "Capabilities now: " + api(:get, "bundleIds/#{bundle['id']}/bundleIdCapabilities")["data"]
  .map { |c| c["attributes"]["capabilityType"] }.sort.join(", ")
