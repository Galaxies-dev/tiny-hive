#!/usr/bin/env ruby
# (From tiny-coffee, plus: registers the bundle ID when it is missing.)
# Fetches the App Store provisioning profile for a bundle ID from App Store
# Connect, creating it (signed by every distribution cert on the team) when no
# active one exists yet; stale same-name profiles are deleted first. Writes
# the .mobileprovision to OUTPUT_PATH.
#
#   ruby scripts/asc-profile.rb BUNDLE_ID OUTPUT_PATH
#
# Reads ASC_API_KEY_ID, ASC_API_ISSUER_ID and ASC_KEY_PATH from the environment.
# Uses only the Ruby standard library.

require "base64"
require "json"
require "net/http"
require "openssl"
require "uri"

bundle_id, output_path = ARGV
abort "usage: asc-profile.rb BUNDLE_ID OUTPUT_PATH" unless bundle_id && output_path

def jwt
  header = { alg: "ES256", kid: ENV.fetch("ASC_API_KEY_ID"), typ: "JWT" }
  now = Time.now.to_i
  payload = { iss: ENV.fetch("ASC_API_ISSUER_ID"), iat: now, exp: now + 600, aud: "appstoreconnect-v1" }
  enc = ->(h) { Base64.urlsafe_encode64(h.to_json, padding: false) }
  input = "#{enc.(header)}.#{enc.(payload)}"
  key = OpenSSL::PKey::EC.new(File.read(ENV.fetch("ASC_KEY_PATH")))
  # OpenSSL returns a DER signature; JWT wants the raw 64-byte r||s form.
  der = OpenSSL::ASN1.decode(key.sign(OpenSSL::Digest::SHA256.new, input))
  raw = der.value.map { |i| i.value.to_s(2).rjust(32, "\x00") }.join
  "#{input}.#{Base64.urlsafe_encode64(raw, padding: false)}"
end

def api(method, path, body = nil)
  uri = URI("https://api.appstoreconnect.apple.com/v1/#{path}")
  req = { get: Net::HTTP::Get, post: Net::HTTP::Post, delete: Net::HTTP::Delete }.fetch(method).new(uri)
  req["Authorization"] = "Bearer #{jwt}"
  req["Content-Type"] = "application/json"
  req.body = body.to_json if body
  res = Net::HTTP.start(uri.host, uri.port, use_ssl: true) { |http| http.request(req) }
  abort "ASC API #{method.upcase} #{path} failed (#{res.code}): #{res.body}" unless res.is_a?(Net::HTTPSuccess)
  res.body.to_s.empty? ? {} : JSON.parse(res.body)
end

name = "#{bundle_id} AppStore"
query = URI.encode_www_form("filter[name]" => name, "filter[profileType]" => "IOS_APP_STORE")
profiles = api(:get, "profiles?#{query}")["data"]
profile = profiles.find { |p| p["attributes"]["profileState"] == "ACTIVE" }

unless profile
  # A profile goes INVALID when the App ID's capabilities or the certs change.
  # It still holds the name, so remove it before creating a fresh one.
  profiles.each do |p|
    warn "Deleting #{p["attributes"]["profileState"].downcase} profile '#{name}' (#{p["id"]})..."
    api(:delete, "profiles/#{p["id"]}")
  end

  bundle = api(:get, "bundleIds?#{URI.encode_www_form('filter[identifier]' => bundle_id)}")["data"]
           .find { |b| b["attributes"]["identifier"] == bundle_id }
  unless bundle
    warn "Registering bundle ID #{bundle_id}..."
    bundle = api(:post, "bundleIds", {
      data: { type: "bundleIds", attributes: { identifier: bundle_id, name: ENV.fetch("APP_NAME", bundle_id), platform: "IOS" } }
    })["data"]
  end

  certs = api(:get, "certificates?filter[certificateType]=DISTRIBUTION,IOS_DISTRIBUTION")["data"]
  abort "No distribution certificates on the team" if certs.empty?

  warn "Creating provisioning profile '#{name}'..."
  profile = api(:post, "profiles", {
    data: {
      type: "profiles",
      attributes: { name: name, profileType: "IOS_APP_STORE" },
      relationships: {
        bundleId: { data: { type: "bundleIds", id: bundle["id"] } },
        certificates: { data: certs.map { |c| { type: "certificates", id: c["id"] } } }
      }
    }
  })["data"]
end

File.binwrite(output_path, Base64.decode64(profile["attributes"]["profileContent"]))
puts profile["attributes"]["uuid"]
